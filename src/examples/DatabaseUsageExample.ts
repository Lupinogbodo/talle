// Example: Database Usage in Controllers
// This file demonstrates how to use the models and database services

import { Request, Response } from 'express';
import { DatabasePool, createDatabasePool } from '../database/pool';
import { DatabaseQueryService } from '../database/queryService';
import { Restaurant, IRestaurantInput } from '../models';

/**
 * Example Restaurant Controller using database models and services
 */
export class RestaurantController {
  private pool: DatabasePool;

  constructor() {
    this.pool = createDatabasePool();
  }

  /**
   * Get all restaurants
   * Example: GET /api/v1/restaurants
   */
  async getAllRestaurants(_req: Request, res: Response): Promise<void> {
    try {
      const client = await this.pool.getClient();
      try {
        const restaurants = await DatabaseQueryService.getRestaurants(client);
        res.json({ data: restaurants });
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Failed to fetch restaurants:', error);
      res.status(500).json({ error: 'Failed to fetch restaurants' });
    }
  }

  /**
   * Get restaurant by ID with tables
   * Example: GET /api/v1/restaurants/:id
   */
  async getRestaurantById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const client = await this.pool.getClient();
      try {
        const restaurant = await DatabaseQueryService.getRestaurantById(client, id);
        if (!restaurant) {
          res.status(404).json({ error: 'Restaurant not found' });
          return;
        }

        const tables = await DatabaseQueryService.getTablesByRestaurant(client, id);
        res.json({ data: { ...restaurant, tables } });
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Failed to fetch restaurant:', error);
      res.status(500).json({ error: 'Failed to fetch restaurant' });
    }
  }

  /**
   * Create new restaurant
   * Example: POST /api/v1/restaurants
   */
  async createRestaurant(req: Request, res: Response): Promise<void> {
    try {
      const input: IRestaurantInput = req.body;

      // Validate input using model
      const tempRestaurant = new Restaurant({
        id: '',
        created_at: new Date(),
        updated_at: new Date(),
        ...input,
      });

      const validation = tempRestaurant.validate();
      if (!validation.isValid) {
        res.status(400).json({ errors: validation.errors });
        return;
      }

      const client = await this.pool.getClient();
      try {
        const restaurant = await DatabaseQueryService.createRestaurant(client, input);
        res.status(201).json({ data: restaurant });
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Failed to create restaurant:', error);
      res.status(500).json({ error: 'Failed to create restaurant' });
    }
  }

  /**
   * Get restaurant statistics
   * Example: GET /api/v1/restaurants/:id/stats
   */
  async getRestaurantStats(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const client = await this.pool.getClient();
      try {
        const stats = await DatabaseQueryService.getRestaurantStats(client, id);
        res.json({ data: stats });
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Failed to fetch restaurant stats:', error);
      res.status(500).json({ error: 'Failed to fetch restaurant stats' });
    }
  }
}

// ============================================================================
// USAGE EXAMPLES IN YOUR APPLICATION
// ============================================================================

/**
 * Example 1: Initialize database connection in app startup
 */
export async function initializeDatabase() {
  const pool = createDatabasePool();
  await pool.connect();
  console.log('Database connected');
  return pool;
}

/**
 * Example 2: Query restaurants
 */
export async function exampleQueryRestaurants() {
  const pool = createDatabasePool();
  const client = await pool.getClient();
  try {
    const restaurants = await DatabaseQueryService.getRestaurants(client);
    console.log('Restaurants:', restaurants);
  } finally {
    client.release();
  }
}

/**
 * Example 3: Create a reservation with validation
 */
export async function exampleCreateReservation() {
  const pool = createDatabasePool();
  const client = await pool.getClient();
  try {
    // 1. Validate input using model
    const { Reservation, ReservationStatus } = await import('../models');
    const reservationData = {
      id: 'temp',
      restaurant_id: 'restaurant-uuid',
      customer_name: 'John Doe',
      customer_email: 'john@example.com',
      phone: '+1-555-0100',
      party_size: 4,
      reservation_date: '2026-01-15',
      start_time: '19:00:00',
      end_time: '20:30:00',
      status: ReservationStatus.PENDING,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const reservation = new Reservation(reservationData);
    const validation = reservation.validate();

    if (!validation.isValid) {
      console.error('Validation errors:', validation.errors);
      return;
    }

    // 2. Check for conflicts
    const conflicts = await DatabaseQueryService.getConflictingReservations(
      client,
      'table-uuid',
      '2026-01-15',
      '19:00:00',
      '20:30:00'
    );

    if (conflicts.length > 0) {
      console.error('Time slot already reserved');
      return;
    }

    // 3. Create reservation
    const created = await DatabaseQueryService.createReservation(client, {
      restaurant_id: 'restaurant-uuid',
      table_id: 'table-uuid',
      customer_name: 'John Doe',
      customer_email: 'john@example.com',
      phone: '+1-555-0100',
      party_size: 4,
      reservation_date: '2026-01-15',
      start_time: '19:00:00',
      end_time: '20:30:00',
      status: ReservationStatus.PENDING,
    });

    console.log('Reservation created:', created);
  } finally {
    client.release();
  }
}

/**
 * Example 4: Find available tables with proper capacity
 */
export async function exampleFindAvailableTables() {
  const pool = createDatabasePool();
  const client = await pool.getClient();
  try {
    const availableTables = await DatabaseQueryService.getAvailableTables(
      client,
      'restaurant-uuid',
      4 // minimum capacity for 4 people
    );

    console.log('Available tables:', availableTables);
  } finally {
    client.release();
  }
}

/**
 * Example 5: Use transactions for complex operations
 */
export async function exampleTransactionFlow() {
  const pool = createDatabasePool();

  await pool.transaction(async (client) => {
    // 1. Create a new reservation
    const reservation = await DatabaseQueryService.createReservation(client, {
      restaurant_id: 'restaurant-uuid',
      customer_name: 'Jane Smith',
      phone: '+1-555-0200',
      party_size: 2,
      reservation_date: '2026-01-20',
      start_time: '19:00:00',
      end_time: '20:30:00',
      status: 'pending' as any, // Will be properly typed
    });

    // 2. Find available table
    const tables = await DatabaseQueryService.getAvailableTables(
      client,
      'restaurant-uuid',
      2
    );

    if (tables.length > 0) {
      // 3. Assign table to reservation
      await DatabaseQueryService.assignTableToReservation(
        client,
        reservation.id,
        tables[0].id
      );

      // 4. Update status to confirmed
      await DatabaseQueryService.updateReservationStatus(
        client,
        reservation.id,
        'confirmed' as any // Will be properly typed
      );

      console.log('Reservation confirmed:', reservation.id);
    }

    // Transaction automatically commits if no error,
    // or rolls back if any error is thrown
  });
}

export default RestaurantController;
