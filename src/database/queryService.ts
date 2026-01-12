// Database Query Service
// Provides query methods for database operations

import { PoolClient } from 'pg';
import { IRestaurant, ITable, IReservation, ReservationStatus } from '../models';

/**
 * Database query service for executing database operations
 */
export class DatabaseQueryService {
  /**
   * Get all restaurants
   */
  static async getRestaurants(
    client: PoolClient
  ): Promise<IRestaurant[]> {
    const query = `
      SELECT 
        id, name, address, city, phone, email,
        opening_time, closing_time, total_tables, capacity,
        created_at, updated_at
      FROM restaurants
      ORDER BY name ASC
    `;
    const result = await client.query<IRestaurant>(query);
    return result.rows;
  }

  /**
   * Get restaurant by ID
   */
  static async getRestaurantById(
    client: PoolClient,
    id: string
  ): Promise<IRestaurant | null> {
    const query = `
      SELECT 
        id, name, address, city, phone, email,
        opening_time, closing_time, total_tables, capacity,
        created_at, updated_at
      FROM restaurants
      WHERE id = $1
    `;
    const result = await client.query<IRestaurant>(query, [id]);
    return result.rows[0] || null;
  }

  /**
   * Create new restaurant
   */
  static async createRestaurant(
    client: PoolClient,
    data: {
      name: string;
      address?: string;
      city?: string;
      phone?: string;
      email?: string;
      opening_time: string;
      closing_time: string;
      total_tables: number;
      capacity: number;
    }
  ): Promise<IRestaurant> {
    const query = `
      INSERT INTO restaurants 
        (name, address, city, phone, email, opening_time, closing_time, total_tables, capacity)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, name, address, city, phone, email, opening_time, closing_time, 
                total_tables, capacity, created_at, updated_at
    `;
    const result = await client.query<IRestaurant>(query, [
      data.name,
      data.address,
      data.city,
      data.phone,
      data.email,
      data.opening_time,
      data.closing_time,
      data.total_tables,
      data.capacity,
    ]);
    return result.rows[0];
  }

  /**
   * Get tables for restaurant
   */
  static async getTablesByRestaurant(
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
   * Get available tables for a restaurant
   */
  static async getAvailableTables(
    client: PoolClient,
    restaurantId: string,
    minCapacity?: number
  ): Promise<ITable[]> {
    let query = `
      SELECT 
        id, restaurant_id, table_number, capacity, location,
        is_available, created_at, updated_at
      FROM tables
      WHERE restaurant_id = $1 AND is_available = true
    `;
    const params: any[] = [restaurantId];

    if (minCapacity) {
      query += ` AND capacity >= $2`;
      params.push(minCapacity);
    }

    query += ` ORDER BY capacity ASC`;

    const result = await client.query<ITable>(query, params);
    return result.rows;
  }

  /**
   * Create new table
   */
  static async createTable(
    client: PoolClient,
    data: {
      restaurant_id: string;
      table_number: number;
      capacity: number;
      location?: string;
    }
  ): Promise<ITable> {
    const query = `
      INSERT INTO tables (restaurant_id, table_number, capacity, location)
      VALUES ($1, $2, $3, $4)
      RETURNING id, restaurant_id, table_number, capacity, location, is_available, created_at, updated_at
    `;
    const result = await client.query<ITable>(query, [
      data.restaurant_id,
      data.table_number,
      data.capacity,
      data.location,
    ]);
    return result.rows[0];
  }

  /**
   * Get reservations for restaurant on specific date
   */
  static async getReservationsByDate(
    client: PoolClient,
    restaurantId: string,
    date: string
  ): Promise<IReservation[]> {
    const query = `
      SELECT 
        id, restaurant_id, table_id, customer_name, customer_email,
        phone, party_size, reservation_date, start_time, end_time,
        duration_minutes, special_requests, status, created_at, updated_at
      FROM reservations
      WHERE restaurant_id = $1 AND reservation_date = $2
      ORDER BY start_time ASC
    `;
    const result = await client.query<IReservation>(query, [
      restaurantId,
      date,
    ]);
    return result.rows;
  }

  /**
   * Get upcoming reservations for restaurant
   */
  static async getUpcomingReservations(
    client: PoolClient,
    restaurantId: string,
    daysAhead: number = 30
  ): Promise<IReservation[]> {
    const query = `
      SELECT 
        id, restaurant_id, table_id, customer_name, customer_email,
        phone, party_size, reservation_date, start_time, end_time,
        duration_minutes, special_requests, status, created_at, updated_at
      FROM reservations
      WHERE restaurant_id = $1 
        AND reservation_date >= CURRENT_DATE
        AND reservation_date <= CURRENT_DATE + INTERVAL '${daysAhead} days'
        AND status IN ($2, $3)
      ORDER BY reservation_date ASC, start_time ASC
    `;
    const result = await client.query<IReservation>(query, [
      restaurantId,
      ReservationStatus.PENDING,
      ReservationStatus.CONFIRMED,
    ]);
    return result.rows;
  }

  /**
   * Get conflicting reservations for a table
   */
  static async getConflictingReservations(
    client: PoolClient,
    tableId: string,
    date: string,
    startTime: string,
    endTime: string
  ): Promise<IReservation[]> {
    const query = `
      SELECT 
        id, restaurant_id, table_id, customer_name, customer_email,
        phone, party_size, reservation_date, start_time, end_time,
        duration_minutes, special_requests, status, created_at, updated_at
      FROM reservations
      WHERE table_id = $1 
        AND reservation_date = $2
        AND status IN ($3, $4)
        AND NOT (end_time <= $5 OR start_time >= $6)
    `;
    const result = await client.query<IReservation>(query, [
      tableId,
      date,
      ReservationStatus.CONFIRMED,
      ReservationStatus.CHECKED_IN,
      startTime,
      endTime,
    ]);
    return result.rows;
  }

  /**
   * Create new reservation
   */
  static async createReservation(
    client: PoolClient,
    data: {
      restaurant_id: string;
      table_id?: string;
      customer_name: string;
      customer_email?: string;
      phone: string;
      party_size: number;
      reservation_date: string;
      start_time: string;
      end_time: string;
      special_requests?: string;
      status?: ReservationStatus;
    }
  ): Promise<IReservation> {
    const query = `
      INSERT INTO reservations 
        (restaurant_id, table_id, customer_name, customer_email, phone, party_size, 
         reservation_date, start_time, end_time, special_requests, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING id, restaurant_id, table_id, customer_name, customer_email, phone, 
                party_size, reservation_date, start_time, end_time, duration_minutes,
                special_requests, status, created_at, updated_at
    `;
    const result = await client.query<IReservation>(query, [
      data.restaurant_id,
      data.table_id,
      data.customer_name,
      data.customer_email,
      data.phone,
      data.party_size,
      data.reservation_date,
      data.start_time,
      data.end_time,
      data.special_requests,
      data.status || ReservationStatus.PENDING,
    ]);
    return result.rows[0];
  }

  /**
   * Update reservation status
   */
  static async updateReservationStatus(
    client: PoolClient,
    reservationId: string,
    status: ReservationStatus
  ): Promise<IReservation> {
    const query = `
      UPDATE reservations
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING id, restaurant_id, table_id, customer_name, customer_email, phone,
                party_size, reservation_date, start_time, end_time, duration_minutes,
                special_requests, status, created_at, updated_at
    `;
    const result = await client.query<IReservation>(query, [status, reservationId]);
    return result.rows[0];
  }

  /**
   * Assign table to reservation
   */
  static async assignTableToReservation(
    client: PoolClient,
    reservationId: string,
    tableId: string
  ): Promise<IReservation> {
    const query = `
      UPDATE reservations
      SET table_id = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING id, restaurant_id, table_id, customer_name, customer_email, phone,
                party_size, reservation_date, start_time, end_time, duration_minutes,
                special_requests, status, created_at, updated_at
    `;
    const result = await client.query<IReservation>(query, [tableId, reservationId]);
    return result.rows[0];
  }

  /**
   * Get reservation by ID
   */
  static async getReservationById(
    client: PoolClient,
    id: string
  ): Promise<IReservation | null> {
    const query = `
      SELECT 
        id, restaurant_id, table_id, customer_name, customer_email,
        phone, party_size, reservation_date, start_time, end_time,
        duration_minutes, special_requests, status, created_at, updated_at
      FROM reservations
      WHERE id = $1
    `;
    const result = await client.query<IReservation>(query, [id]);
    return result.rows[0] || null;
  }

  /**
   * Search reservations by phone number
   */
  static async findReservationsByPhone(
    client: PoolClient,
    phone: string
  ): Promise<IReservation[]> {
    const query = `
      SELECT 
        id, restaurant_id, table_id, customer_name, customer_email,
        phone, party_size, reservation_date, start_time, end_time,
        duration_minutes, special_requests, status, created_at, updated_at
      FROM reservations
      WHERE phone = $1
      ORDER BY reservation_date DESC, start_time DESC
    `;
    const result = await client.query<IReservation>(query, [phone]);
    return result.rows;
  }

  /**
   * Get statistics for a restaurant
   */
  static async getRestaurantStats(
    client: PoolClient,
    restaurantId: string
  ): Promise<{
    totalReservations: number;
    pendingReservations: number;
    confirmedReservations: number;
    totalTables: number;
    availableTables: number;
  }> {
    const query = `
      SELECT 
        (SELECT COUNT(*) FROM reservations WHERE restaurant_id = $1) as total_reservations,
        (SELECT COUNT(*) FROM reservations WHERE restaurant_id = $1 AND status = $2) as pending,
        (SELECT COUNT(*) FROM reservations WHERE restaurant_id = $1 AND status = $3) as confirmed,
        (SELECT COUNT(*) FROM tables WHERE restaurant_id = $1) as total_tables,
        (SELECT COUNT(*) FROM tables WHERE restaurant_id = $1 AND is_available = true) as available
    `;
    const result = await client.query(query, [
      restaurantId,
      ReservationStatus.PENDING,
      ReservationStatus.CONFIRMED,
    ]);
    
    const row = result.rows[0];
    return {
      totalReservations: parseInt(row.total_reservations),
      pendingReservations: parseInt(row.pending),
      confirmedReservations: parseInt(row.confirmed),
      totalTables: parseInt(row.total_tables),
      availableTables: parseInt(row.available),
    };
  }
}

export default DatabaseQueryService;
