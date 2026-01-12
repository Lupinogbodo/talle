// Table Availability Service
// Service for checking table availability considering reservations and buffer time

import { PoolClient } from 'pg';
import { ITable } from '../models/Table';
import { ReservationStatus } from '../models/Reservation';
import { ValidationError, DatabaseError } from '../errors/CustomErrors';
import { Logger } from './Logger';

/**
 * Available table details with availability info
 */
export interface IAvailableTableDetail extends ITable {
  remainingCapacity: number;
  availableFrom: string;
  availableUntil: string;
}

/**
 * Table availability check result
 */
export interface ITableAvailabilityResult {
  restaurantId: string;
  requestedDate: string;
  requestedStartTime: string;
  requestedEndTime: string;
  requestedPartySize: number;
  bufferMinutes: number;
  availableTables: IAvailableTableDetail[];
  totalTablesChecked: number;
}

/**
 * Table Availability Service
 * Checks table availability considering capacity, reservations, and buffer time
 */
export class TableAvailabilityService {
  /**
   * Default buffer time between bookings in minutes
   */
  private static readonly DEFAULT_BUFFER_MINUTES = 15;

  /**
   * Check table availability for a specific time slot
   *
   * @param client Database client
   * @param restaurantId Restaurant ID
   * @param partySize Required party size
   * @param date Reservation date (YYYY-MM-DD format)
   * @param startTime Start time (HH:MM format)
   * @param duration Duration in minutes
   * @param bufferMinutes Optional buffer time between bookings (default: 15)
   * @returns Available tables with details
   */
  static async checkAvailability(
    client: PoolClient,
    restaurantId: string,
    partySize: number,
    date: string,
    startTime: string,
    duration: number,
    bufferMinutes: number = this.DEFAULT_BUFFER_MINUTES
  ): Promise<ITableAvailabilityResult> {
    // Validate inputs
    if (partySize <= 0) {
      throw new ValidationError('Party size must be greater than 0', { partySize });
    }

    if (duration <= 0) {
      throw new ValidationError('Duration must be greater than 0', { duration });
    }

    try {
      // Calculate end time
      const endTime = this.calculateEndTime(startTime, duration);

      // Calculate actual time range considering buffer
      const bufferedStartTime = this.subtractMinutes(startTime, bufferMinutes);
      const bufferedEndTime = this.addMinutes(endTime, bufferMinutes);

      // Get all tables for the restaurant
      const tables = await this.getRestaurantTables(client, restaurantId);

      // Filter tables by capacity requirement
      const capableTables = tables.filter((table) => table.capacity >= partySize);

      // Check each capable table for conflicts
      const availableTables: IAvailableTableDetail[] = [];

      for (const table of capableTables) {
        const hasConflict = await this.hasReservationConflict(
          client,
          table.id,
          date,
          bufferedStartTime,
          bufferedEndTime
        );

        if (!hasConflict) {
          availableTables.push({
            ...table,
            remainingCapacity: table.capacity - partySize,
            availableFrom: startTime,
            availableUntil: endTime,
          });
        }
      }

      return {
        restaurantId,
        requestedDate: date,
        requestedStartTime: startTime,
        requestedEndTime: endTime,
        requestedPartySize: partySize,
        bufferMinutes,
        availableTables,
        totalTablesChecked: capableTables.length,
      };
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error checking table availability', { restaurantId, partySize, date, message: dbError.message });
      throw new DatabaseError('Failed to check table availability', dbError);
    }
  }

  /**
   * Get all tables for a restaurant, including availability info
   */
  static async getRestaurantTables(
    client: PoolClient,
    restaurantId: string
  ): Promise<ITable[]> {
    const query = `
      SELECT 
        id, restaurant_id, table_number, capacity, location,
        is_available, created_at, updated_at
      FROM tables
      WHERE restaurant_id = $1
      ORDER BY table_number ASC
    `;
    const result = await client.query<ITable>(query, [restaurantId]);
    return result.rows;
  }

  /**
   * Check if a table has conflicting reservations in the given time range
   *
   * Uses SQL time range overlap logic:
   * Two ranges overlap if: NOT (end1 <= start2 OR end2 <= start1)
   * Which simplifies to: (start1 < end2 AND start2 < end1)
   */
  static async hasReservationConflict(
    client: PoolClient,
    tableId: string,
    date: string,
    startTime: string,
    endTime: string
  ): Promise<boolean> {
    const query = `
      SELECT COUNT(*) as conflict_count
      FROM reservations
      WHERE table_id = $1 
        AND reservation_date = $2
        AND status IN ($3, $4, $5)
        AND NOT (end_time <= $6 OR start_time >= $7)
    `;

    const result = await client.query<{ conflict_count: string }>(query, [
      tableId,
      date,
      ReservationStatus.CONFIRMED,
      ReservationStatus.CHECKED_IN,
      ReservationStatus.PENDING,
      startTime,
      endTime,
    ]);

    const conflictCount = parseInt(result.rows[0].conflict_count, 10);
    return conflictCount > 0;
  }

  /**
   * Get detailed availability report for a table on a specific date
   */
  static async getTableAvailabilitySchedule(
    client: PoolClient,
    tableId: string,
    date: string
  ): Promise<
    Array<{
      timeSlot: string;
      startTime: string;
      endTime: string;
      isAvailable: boolean;
    }>
  > {
    const query = `
      SELECT 
        start_time, end_time, status
      FROM reservations
      WHERE table_id = $1 
        AND reservation_date = $2
        AND status IN ($3, $4, $5)
      ORDER BY start_time ASC
    `;

    const result = await client.query<{
      start_time: string;
      end_time: string;
      status: ReservationStatus;
    }>(query, [
      tableId,
      date,
      ReservationStatus.CONFIRMED,
      ReservationStatus.CHECKED_IN,
      ReservationStatus.PENDING,
    ]);

    const reservations = result.rows;
    const schedule: Array<{
      timeSlot: string;
      startTime: string;
      endTime: string;
      isAvailable: boolean;
    }> = [];

    // Generate busy slots
    for (const reservation of reservations) {
      schedule.push({
        timeSlot: `${reservation.start_time}-${reservation.end_time}`,
        startTime: reservation.start_time,
        endTime: reservation.end_time,
        isAvailable: false,
      });
    }

    return schedule;
  }

  /**
   * Get next available time slots for a table on a specific date
   */
  static async getNextAvailableSlots(
    client: PoolClient,
    tableId: string,
    date: string,
    restaurantOpeningTime: string,
    restaurantClosingTime: string,
    slotDuration: number = 60,
    bufferMinutes: number = this.DEFAULT_BUFFER_MINUTES
  ): Promise<
    Array<{
      startTime: string;
      endTime: string;
      available: boolean;
    }>
  > {
    const schedule = await this.getTableAvailabilitySchedule(
      client,
      tableId,
      date
    );

    const slots: Array<{
      startTime: string;
      endTime: string;
      available: boolean;
    }> = [];

    // Generate time slots
    let currentTime = this.parseTime(restaurantOpeningTime);
    const closingTime = this.parseTime(restaurantClosingTime);

    while (currentTime < closingTime) {
      const slotStart = this.minutesToTimeString(currentTime);
      const slotEnd = this.minutesToTimeString(currentTime + slotDuration);

      // Check if this slot conflicts with any reservation
      const hasConflict = schedule.some(
        (reserved) =>
          !(
            this.parseTime(slotEnd) <= this.parseTime(reserved.startTime) ||
            this.parseTime(slotStart) >= this.parseTime(reserved.endTime)
          )
      );

      slots.push({
        startTime: slotStart,
        endTime: slotEnd,
        available: !hasConflict,
      });

      currentTime += slotDuration + bufferMinutes;
    }

    return slots;
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  /**
   * Calculate end time based on start time and duration
   */
  private static calculateEndTime(startTime: string, durationMinutes: number): string {
    const minutes = this.parseTime(startTime);
    const endMinutes = minutes + durationMinutes;
    return this.minutesToTimeString(endMinutes);
  }

  /**
   * Add minutes to a time string (HH:MM format)
   */
  private static addMinutes(timeStr: string, minutes: number): string {
    const totalMinutes = this.parseTime(timeStr) + minutes;
    return this.minutesToTimeString(totalMinutes);
  }

  /**
   * Subtract minutes from a time string (HH:MM format)
   */
  private static subtractMinutes(timeStr: string, minutes: number): string {
    const totalMinutes = Math.max(0, this.parseTime(timeStr) - minutes);
    return this.minutesToTimeString(totalMinutes);
  }

  /**
   * Parse time string (HH:MM or HH:MM:SS) to total minutes since midnight
   */
  private static parseTime(timeStr: string): number {
    const parts = timeStr.split(':');
    const hours = parseInt(parts[0], 10);
    const minutes = parseInt(parts[1], 10);
    return hours * 60 + minutes;
  }

  /**
   * Convert total minutes since midnight to time string (HH:MM format)
   */
  private static minutesToTimeString(minutes: number): string {
    // Ensure minutes wrap around at 24 hours (1440 minutes)
    const normalizedMinutes = minutes % 1440;
    const hours = Math.floor(normalizedMinutes / 60);
    const mins = normalizedMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  /**
   * Validate time format (HH:MM or HH:MM:SS)
   */
  static isValidTimeFormat(timeStr: string): boolean {
    const regex = /^([0-1][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
    if (!regex.test(timeStr)) {
      throw new ValidationError('Invalid time format. Expected HH:MM or HH:MM:SS', { timeStr });
    }
    return true;
  }

  /**
   * Validate date format (YYYY-MM-DD)
   */
  static isValidDateFormat(dateStr: string): boolean {
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex.test(dateStr)) {
      throw new ValidationError('Invalid date format. Expected YYYY-MM-DD', { dateStr });
    }

    const date = new Date(dateStr);
    if (!(date instanceof Date) || isNaN(date.getTime())) {
      throw new ValidationError('Invalid date value', { dateStr });
    }
    return true;
  }

  /**
   * Check if date is in the future
   */
  static isFutureDate(dateStr: string): boolean {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date < today) {
      throw new ValidationError('Reservation date must be in the future', { dateStr });
    }
    return true;
  }
}
