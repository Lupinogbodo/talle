// Reservation Controller
// Handles reservation-related HTTP requests with comprehensive business logic

import { Request, Response } from 'express';
import { DatabasePool } from '../database/pool';
import { DatabaseQueryService } from '../database/queryService';
import { TableAvailabilityService } from '../services/TableAvailabilityService';
import { ReservationStatus, IReservation } from '../models/Reservation';
import { getConfig } from '../config/env';
import { ValidationError, NotFoundError, ConflictError, DatabaseError } from '../errors/CustomErrors';
import { Logger } from '../services/Logger';

/**
 * Reservation Controller
 * Manages reservation creation, retrieval, and updates
 */
export class ReservationController {
  private pool: DatabasePool;

  constructor(pool?: DatabasePool) {
    if (pool) {
      this.pool = pool;
    } else {
      const config = getConfig();
      this.pool = new DatabasePool({
        host: config.database.host,
        port: config.database.port,
        database: config.database.name,
        user: config.database.user,
        password: config.database.password,
        max: config.database.max,
        idleTimeoutMillis: config.database.idleTimeoutMillis,
        connectionTimeoutMillis: config.database.connectionTimeoutMillis,
      });
    }
  }

  /**
   * Create a new reservation
   * POST /api/v1/restaurants/:restaurantId/reservations
   *
   * Business Logic:
   * 1. Validate all inputs (middleware handles this)
   * 2. Verify restaurant exists
   * 3. Check restaurant operating hours
   * 4. Check table availability
   * 5. Assign available table (if not specified)
   * 6. Create reservation with transaction (prevent double-booking)
   * 7. Return 201 with reservation details or 409 if double-booked
   */
  async createReservation(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { restaurantId } = req.params;
      const {
        customer_name,
        customer_email,
        phone,
        party_size,
        reservation_date,
        start_time,
        duration_minutes,
        special_requests,
        table_id,
      } = req.body;

      // 1. Verify restaurant exists
      const restaurant = await DatabaseQueryService.getRestaurantById(client, restaurantId);
      if (!restaurant) {
        throw new NotFoundError('Restaurant not found', { restaurantId });
      }

      // 2. Calculate end time
      const endTime = this.calculateEndTime(start_time, duration_minutes);

      // 3. Check if reservation is within operating hours
      if (!this.isWithinOperatingHours(start_time, endTime, restaurant.opening_time, restaurant.closing_time)) {
        throw new ValidationError('Reservation time outside restaurant operating hours', {
          startTime: start_time,
          endTime,
          restaurantHours: `${restaurant.opening_time} - ${restaurant.closing_time}`,
        });
      }

      // 4. Check table availability
      const availabilityResult = await TableAvailabilityService.checkAvailability(
        client,
        restaurantId,
        party_size,
        reservation_date,
        start_time,
        duration_minutes,
        15 // Default 15-minute buffer
      );

      if (availabilityResult.availableTables.length === 0) {
        throw new ConflictError('No tables available for requested time', {
          date: reservation_date,
          startTime: start_time,
          endTime,
          partySize: party_size,
        });
      }

      // 5. Determine table to use
      let assignedTableId = table_id;
      if (!assignedTableId) {
        // Auto-select smallest suitable table (best utilization)
        const smallestTable = availabilityResult.availableTables.reduce((min: any, table: any) =>
          table.capacity < min.capacity ? table : min
        );
        assignedTableId = smallestTable.id;
      } else {
        // Verify requested table is actually available
        const isTableAvailable = availabilityResult.availableTables.some(
          (t) => t.id === assignedTableId
        );
        if (!isTableAvailable) {
          throw new ConflictError('Requested table is not available for this time slot', {
            tableId: assignedTableId,
            availableTableIds: availabilityResult.availableTables.map((t) => t.id),
          });
        }
      }

      // 6. Create reservation with transaction (prevent double-booking)
      let newReservation: IReservation;
      try {
        await client.query('BEGIN');

        // Lock the table row for update to prevent concurrent bookings
        const lockQuery = `
          SELECT id FROM tables 
          WHERE id = $1 AND restaurant_id = $2
          FOR UPDATE
        `;
        await client.query(lockQuery, [assignedTableId, restaurantId]);

        // Re-check availability under lock (prevents race condition)
        const conflictCheck = await DatabaseQueryService.getConflictingReservations(
          client,
          assignedTableId,
          reservation_date,
          start_time,
          endTime
        );

        if (conflictCheck.length > 0) {
          await client.query('ROLLBACK');
          throw new ConflictError('Table was just booked by another user', {
            tableId: assignedTableId,
            message: 'Please select another table or time slot',
          });
        }

        // Create the reservation
        newReservation = await DatabaseQueryService.createReservation(client, {
          restaurant_id: restaurantId,
          table_id: assignedTableId,
          customer_name,
          customer_email: customer_email || undefined,
          phone,
          party_size,
          reservation_date,
          start_time,
          end_time: endTime,
          special_requests: special_requests || undefined,
          status: ReservationStatus.PENDING,
        });

        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }

      // 7. Return successful response with 201 status
      res.status(201).json({
        success: true,
        message: 'Reservation created successfully',
        data: {
          id: newReservation.id,
          restaurant_id: newReservation.restaurant_id,
          table_id: newReservation.table_id,
          customer_name: newReservation.customer_name,
          customer_email: newReservation.customer_email,
          phone: newReservation.phone,
          party_size: newReservation.party_size,
          reservation_date: newReservation.reservation_date,
          start_time: newReservation.start_time,
          end_time: newReservation.end_time,
          duration_minutes: newReservation.duration_minutes,
          special_requests: newReservation.special_requests,
          status: newReservation.status,
          created_at: newReservation.created_at,
          updated_at: newReservation.updated_at,
        },
      });
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError || error instanceof ConflictError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error creating reservation', { message: dbError.message });
      throw new DatabaseError('Failed to create reservation', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Get reservation by ID with table and restaurant details
   * GET /api/v1/reservations/:reservationId
   */
  async getReservationById(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { reservationId } = req.params;

      const query = `
        SELECT 
          r.id, r.restaurant_id, r.table_id, r.customer_name, r.customer_email,
          r.phone, r.party_size, r.reservation_date, r.start_time, r.end_time,
          r.duration_minutes, r.special_requests, r.status, r.created_at, r.updated_at,
          t.table_number, t.capacity AS table_capacity, t.location,
          res.name AS restaurant_name, res.address, res.city, res.phone AS restaurant_phone,
          res.opening_time, res.closing_time
        FROM reservations r
        LEFT JOIN tables t ON r.table_id = t.id
        LEFT JOIN restaurants res ON r.restaurant_id = res.id
        WHERE r.id = $1
      `;

      const result = await client.query(query, [reservationId]);
      if (result.rows.length === 0) {
        throw new NotFoundError('Reservation not found', { reservationId });
      }

      const reservation = result.rows[0];
      res.json({
        success: true,
        data: {
          id: reservation.id,
          restaurant_id: reservation.restaurant_id,
          table_id: reservation.table_id,
          customer_name: reservation.customer_name,
          customer_email: reservation.customer_email,
          phone: reservation.phone,
          party_size: reservation.party_size,
          reservation_date: reservation.reservation_date,
          start_time: reservation.start_time,
          end_time: reservation.end_time,
          duration_minutes: reservation.duration_minutes,
          special_requests: reservation.special_requests,
          status: reservation.status,
          created_at: reservation.created_at,
          updated_at: reservation.updated_at,
          table: {
            id: reservation.table_id,
            table_number: reservation.table_number,
            capacity: reservation.table_capacity,
            location: reservation.location,
          },
          restaurant: {
            id: reservation.restaurant_id,
            name: reservation.restaurant_name,
            address: reservation.address,
            city: reservation.city,
            phone: reservation.restaurant_phone,
            opening_time: reservation.opening_time,
            closing_time: reservation.closing_time,
          },
        },
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error retrieving reservation', { message: dbError.message });
      throw new DatabaseError('Failed to retrieve reservation', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Get all reservations for a restaurant with pagination and filtering
   * GET /api/v1/restaurants/:restaurantId/reservations?date=YYYY-MM-DD&status=pending&limit=10&offset=0
   *
   * Query Parameters:
   * - date: Optional YYYY-MM-DD to filter by specific date
   * - status: Optional status filter (pending, confirmed, checked_in, completed, cancelled, no_show)
   * - limit: Number of results per page (default: 20, max: 100)
   * - offset: Number of results to skip (default: 0)
   */
  async getRestaurantReservations(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { restaurantId } = req.params;
      const { status, date, limit = '20', offset = '0' } = req.query;

      // Verify restaurant exists
      const restaurant = await DatabaseQueryService.getRestaurantById(client, restaurantId);
      if (!restaurant) {
        throw new NotFoundError('Restaurant not found', { restaurantId });
      }

      // Parse and validate pagination parameters
      let limitNum = parseInt(limit as string, 10);
      let offsetNum = parseInt(offset as string, 10);

      if (isNaN(limitNum) || limitNum < 1) limitNum = 20;
      if (isNaN(offsetNum) || offsetNum < 0) offsetNum = 0;
      if (limitNum > 100) limitNum = 100; // Max limit of 100

      // Build count query
      let countQuery = `SELECT COUNT(*) as total FROM reservations WHERE restaurant_id = $1`;
      const countParams: any[] = [restaurantId];
      let paramIndex = 2;

      if (date) {
        countQuery += ` AND reservation_date = $${paramIndex}`;
        countParams.push(date);
        paramIndex++;
      }

      if (status) {
        countQuery += ` AND status = $${paramIndex}`;
        countParams.push(status);
        paramIndex++;
      }

      const countResult = await client.query<{ total: string }>(countQuery, countParams);
      const total = parseInt(countResult.rows[0]?.total || '0', 10);

      // Build main query with joins for table and restaurant info
      let dataQuery = `
        SELECT 
          r.id, r.restaurant_id, r.table_id, r.customer_name, r.customer_email,
          r.phone, r.party_size, r.reservation_date, r.start_time, r.end_time,
          r.duration_minutes, r.special_requests, r.status, r.created_at, r.updated_at,
          t.table_number, t.capacity AS table_capacity, t.location
        FROM reservations r
        LEFT JOIN tables t ON r.table_id = t.id
        WHERE r.restaurant_id = $1
      `;
      const dataParams: any[] = [restaurantId];
      paramIndex = 2;

      if (date) {
        dataQuery += ` AND r.reservation_date = $${paramIndex}`;
        dataParams.push(date);
        paramIndex++;
      }

      if (status) {
        dataQuery += ` AND r.status = $${paramIndex}`;
        dataParams.push(status);
        paramIndex++;
      }

      dataQuery += ` ORDER BY r.reservation_date ASC, r.start_time ASC`;
      dataQuery += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
      dataParams.push(limitNum, offsetNum);

      const result = await client.query<any>(dataQuery, dataParams);

      // Format response with pagination metadata
      const reservations = result.rows.map((row) => ({
        id: row.id,
        restaurant_id: row.restaurant_id,
        table_id: row.table_id,
        customer_name: row.customer_name,
        customer_email: row.customer_email,
        phone: row.phone,
        party_size: row.party_size,
        reservation_date: row.reservation_date,
        start_time: row.start_time,
        end_time: row.end_time,
        duration_minutes: row.duration_minutes,
        special_requests: row.special_requests,
        status: row.status,
        created_at: row.created_at,
        updated_at: row.updated_at,
        table: {
          id: row.table_id,
          table_number: row.table_number,
          capacity: row.table_capacity,
          location: row.location,
        },
      }));

      res.json({
        success: true,
        pagination: {
          total,
          limit: limitNum,
          offset: offsetNum,
          pages: Math.ceil(total / limitNum),
          current_page: Math.floor(offsetNum / limitNum) + 1,
        },
        data: reservations,
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error retrieving reservations', { message: dbError.message });
      throw new DatabaseError('Failed to retrieve reservations', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Update reservation status
   * PUT /api/v1/reservations/:reservationId
   */
  async updateReservationStatus(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { reservationId } = req.params;
      const { status } = req.body;

      // Verify reservation exists
      const existing = await DatabaseQueryService.getReservationById(client, reservationId);
      if (!existing) {
        throw new NotFoundError('Reservation not found', { reservationId });
      }

      // Validate status transition
      if (!this.isValidStatusTransition(existing.status, status)) {
        throw new ValidationError('Invalid status transition', {
          currentStatus: existing.status,
          requestedStatus: status,
        });
      }

      // Update reservation
      const updated = await DatabaseQueryService.updateReservationStatus(client, reservationId, status);

      res.json({
        success: true,
        message: 'Reservation updated successfully',
        data: updated,
      });
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error updating reservation', { message: dbError.message });
      throw new DatabaseError('Failed to update reservation', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Cancel reservation
   * DELETE /api/v1/reservations/:reservationId
   */
  async cancelReservation(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { reservationId } = req.params;

      // Get reservation
      const reservation = await DatabaseQueryService.getReservationById(client, reservationId);
      if (!reservation) {
        throw new NotFoundError('Reservation not found', { reservationId });
      }

      // Check if can be cancelled
      if (!this.canBeCancelled(reservation.status)) {
        throw new ValidationError('Reservation cannot be cancelled', {
          status: reservation.status,
        });
      }

      // Update status to cancelled
      const cancelled = await DatabaseQueryService.updateReservationStatus(
        client,
        reservationId,
        ReservationStatus.CANCELLED
      );

      res.json({
        success: true,
        message: 'Reservation cancelled successfully',
        data: cancelled,
      });
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error cancelling reservation', { message: dbError.message });
      throw new DatabaseError('Failed to cancel reservation', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Get available time slots for a restaurant
   * GET /api/v1/restaurants/:restaurantId/available-slots?date=YYYY-MM-DD&partySize=4&duration=120
   *
   * Returns array of available time slots with available tables
   */
  async getAvailableSlots(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { restaurantId } = req.params;
      const { date, partySize: partySizeStr, duration: durationStr } = req.query;

      const partySize = parseInt(partySizeStr as string, 10);
      const duration = parseInt(durationStr as string, 10);

      // Get restaurant details
      const restaurant = await DatabaseQueryService.getRestaurantById(client, restaurantId);
      if (!restaurant) {
        throw new NotFoundError('Restaurant not found', { restaurantId });
      }

      // Get all tables for the restaurant
      const tables = await DatabaseQueryService.getTablesByRestaurant(client, restaurantId);

      // Filter tables that can accommodate the party
      const suitableTables = tables.filter((table) => table.capacity >= partySize);

      if (suitableTables.length === 0) {
        throw new ValidationError('No tables available for this party size', {
          partySize,
          largestTableCapacity: Math.max(...tables.map((t) => t.capacity)),
        });
      }

      // Get all reservations for that date (confirmed and checked-in only)
      const reservations = await DatabaseQueryService.getReservationsByDate(client, restaurantId, date as string);

      // Filter to only confirmed/checked-in reservations
      const activeReservations = reservations.filter(
        (r) => r.status === ReservationStatus.CONFIRMED || r.status === ReservationStatus.CHECKED_IN
      );

      // Parse times
      const parseTime = (timeStr: string): number => {
        const [h, m] = timeStr.split(':').map(Number);
        return h * 60 + m; // minutes since midnight
      };

      const timeToString = (minutes: number): string => {
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      };

      const openingMinutes = parseTime(restaurant.opening_time);
      const closingMinutes = parseTime(restaurant.closing_time);

      // Generate time slots (30-minute intervals)
      const availableSlots: Array<{
        startTime: string;
        endTime: string;
        availableTables: Array<{ id: string; tableNumber: number; capacity: number; location: string }>;
      }> = [];

      const SLOT_INTERVAL = 30; // minutes
      const BUFFER_TIME = 10; // minutes between reservations

      for (let slotStart = openingMinutes; slotStart + duration <= closingMinutes; slotStart += SLOT_INTERVAL) {
        const slotEnd = slotStart + duration;
        const slotStartStr = timeToString(slotStart);
        const slotEndStr = timeToString(slotEnd);

        // Find tables available for this time slot
        const availableTables = suitableTables.filter((table) => {
          // Check if table has any conflicting reservations
          const hasConflict = activeReservations.some((reservation) => {
            if (reservation.table_id !== table.id) {
              return false;
            }

            const reservationStart = parseTime(reservation.start_time);
            const reservationEnd = parseTime(reservation.end_time);

            // Check for overlap with buffer time
            return !(slotEnd + BUFFER_TIME <= reservationStart || slotStart >= reservationEnd + BUFFER_TIME);
          });

          return !hasConflict;
        });

        // Only include slots that have available tables
        if (availableTables.length > 0) {
          availableSlots.push({
            startTime: slotStartStr,
            endTime: slotEndStr,
            availableTables: availableTables.map((t) => ({
              id: t.id,
              tableNumber: t.table_number,
              capacity: t.capacity,
              location: t.location || 'Not specified',
            })),
          });
        }
      }

      res.json({
        success: true,
        data: {
          date,
          partySize,
          duration,
          restaurantHours: {
            opening: restaurant.opening_time,
            closing: restaurant.closing_time,
          },
          availableSlots,
          totalAvailableSlots: availableSlots.length,
        },
      });
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error calculating available slots', { message: dbError.message });
      throw new DatabaseError('Failed to calculate available slots', dbError);
    } finally {
      client.release();
    }
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  /**
   * Calculate end time based on start time and duration
   */
  private calculateEndTime(startTime: string, durationMinutes: number): string {
    const [hours, minutes] = startTime.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + durationMinutes;
    const endHours = Math.floor(totalMinutes / 60);
    const endMinutes = totalMinutes % 60;

    return `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;
  }

  /**
   * Check if reservation time is within operating hours
   */
  private isWithinOperatingHours(
    startTime: string,
    endTime: string,
    openingTime: string,
    closingTime: string
  ): boolean {
    const parseTime = (timeStr: string): number => {
      const [h, m] = timeStr.split(':').map(Number);
      return h * 60 + m;
    };

    const start = parseTime(startTime);
    const end = parseTime(endTime);
    const opening = parseTime(openingTime);
    const closing = parseTime(closingTime);

    // Reservation must start at or after opening and end at or before closing
    return start >= opening && end <= closing;
  }

  /**
   * Validate status transition rules
   */
  private isValidStatusTransition(currentStatus: ReservationStatus, newStatus: ReservationStatus): boolean {
    const validTransitions: Record<string, string[]> = {
      [ReservationStatus.PENDING]: [
        ReservationStatus.CONFIRMED,
        ReservationStatus.CANCELLED,
      ],
      [ReservationStatus.CONFIRMED]: [
        ReservationStatus.CHECKED_IN,
        ReservationStatus.CANCELLED,
        ReservationStatus.NO_SHOW,
      ],
      [ReservationStatus.CHECKED_IN]: [
        ReservationStatus.COMPLETED,
      ],
      [ReservationStatus.COMPLETED]: [],
      [ReservationStatus.CANCELLED]: [],
      [ReservationStatus.NO_SHOW]: [],
    };

    return validTransitions[currentStatus]?.includes(newStatus) || false;
  }

  /**
   * Check if reservation can be cancelled
   */
  private canBeCancelled(status: ReservationStatus): boolean {
    const cancellableStatuses = [
      ReservationStatus.PENDING,
      ReservationStatus.CONFIRMED,
    ];
    return cancellableStatuses.includes(status);
  }
}
