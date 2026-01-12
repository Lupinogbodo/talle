// Restaurant Controller
// Handles restaurant management endpoints

import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { DatabasePool, createDatabasePool } from '../database/pool';
import { DatabaseQueryService } from '../database/queryService';
import { Restaurant, Table, IRestaurantInput, ITableInput } from '../models';
import { ValidationError, NotFoundError, ConflictError, DatabaseError } from '../errors/CustomErrors';
import { Logger } from '../services/Logger';

/**
 * Restaurant Controller
 * Handles all restaurant-related operations
 */
export class RestaurantController {
  private pool: DatabasePool;

  constructor() {
    this.pool = createDatabasePool();
  }

  /**
   * Create a new restaurant
   * POST /api/v1/restaurants
   * 
   * Body:
   * {
   *   "name": "Restaurant Name",
   *   "address": "123 Main St",
   *   "city": "New York",
   *   "phone": "+1-555-0100",
   *   "email": "contact@restaurant.com",
   *   "opening_time": "11:00",
   *   "closing_time": "23:00",
   *   "total_tables": 12,
   *   "capacity": 80
   * }
   */
  async createRestaurant(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', {
          fields: errors.array(),
        });
      }

      const input: IRestaurantInput = req.body;

      // Create temporary model instance for additional validation
      const tempRestaurant = new Restaurant({
        id: 'temp',
        created_at: new Date(),
        updated_at: new Date(),
        ...input,
      });

      // Validate using model
      const validation = tempRestaurant.validate();
      if (!validation.isValid) {
        throw new ValidationError('Validation failed', {
          errors: validation.errors,
        });
      }

      // Save to database
      const restaurant = await DatabaseQueryService.createRestaurant(client, input);
      
      res.status(201).json({ 
        success: true,
        message: 'Restaurant created successfully',
        data: restaurant 
      });
    } catch (error) {
      if (error instanceof DatabaseError) {
        throw error;
      }
      if (error instanceof ValidationError) {
        throw error;
      }
      // Database operation error
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error creating restaurant', { message: dbError.message });
      throw new DatabaseError('Failed to create restaurant', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Get restaurant details with all tables
   * GET /api/v1/restaurants/:restaurantId
   */
  async getRestaurantDetails(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { restaurantId } = req.params;

      // Get restaurant
      const restaurant = await DatabaseQueryService.getRestaurantById(client, restaurantId);
      
      if (!restaurant) {
        throw new NotFoundError('Restaurant not found', { restaurantId });
      }

      // Get tables for restaurant
      const tables = await DatabaseQueryService.getTablesByRestaurant(client, restaurantId);

      res.json({ 
        success: true,
        data: {
          ...restaurant,
          tables
        }
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error fetching restaurant', { restaurantId: req.params.restaurantId });
      throw new DatabaseError('Failed to fetch restaurant', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Get all restaurants
   * GET /api/v1/restaurants
   */
  async getAllRestaurants(_req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const restaurants = await DatabaseQueryService.getRestaurants(client);
      
      res.json({ 
        success: true,
        data: restaurants,
        count: restaurants.length
      });
    } catch (error) {
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error fetching restaurants', { message: dbError.message });
      throw new DatabaseError('Failed to fetch restaurants', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Add a table to restaurant
   * POST /api/v1/restaurants/:restaurantId/tables
   * 
   * Body:
   * {
   *   "table_number": 1,
   *   "capacity": 4,
   *   "location": "Window"
   * }
   */
  async addTableToRestaurant(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', {
          fields: errors.array(),
        });
      }

      const { restaurantId } = req.params;
      const { table_number, capacity, location } = req.body;

      // Verify restaurant exists
      const restaurant = await DatabaseQueryService.getRestaurantById(client, restaurantId);
      if (!restaurant) {
        throw new NotFoundError('Restaurant not found', { restaurantId });
      }

      // Create table input
      const tableInput: ITableInput = {
        restaurant_id: restaurantId,
        table_number,
        capacity,
        location,
      };

      // Create temporary model instance for additional validation
      const tempTable = new Table({
        id: 'temp',
        is_available: true,
        created_at: new Date(),
        updated_at: new Date(),
        ...tableInput,
      });

      // Validate using model
      const validation = tempTable.validate();
      if (!validation.isValid) {
        throw new ValidationError('Validation failed', {
          errors: validation.errors,
        });
      }

      // Save table to database
      const table = await DatabaseQueryService.createTable(client, tableInput);

      res.status(201).json({ 
        success: true,
        message: 'Table added successfully',
        data: table 
      });
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error;
      }
      // Check for unique constraint violation
      if (error instanceof Error && error.message.includes('23505')) {
        throw new ConflictError('Table number already exists for this restaurant', {
          restaurantId: req.params.restaurantId,
          tableNumber: req.body.table_number,
        });
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error adding table', { message: dbError.message });
      throw new DatabaseError('Failed to add table', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Get available tables for a restaurant
   * GET /api/v1/restaurants/:restaurantId/tables/available?capacity=4
   */
  async getAvailableTables(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { restaurantId } = req.params;
      const { capacity } = req.query;

      // Verify restaurant exists
      const restaurant = await DatabaseQueryService.getRestaurantById(client, restaurantId);
      if (!restaurant) {
        throw new NotFoundError('Restaurant not found', { restaurantId });
      }

      // Get available tables
      const minCapacity = capacity ? parseInt(capacity as string, 10) : undefined;
      const tables = await DatabaseQueryService.getAvailableTables(
        client,
        restaurantId,
        minCapacity
      );

      res.json({ 
        success: true,
        data: tables,
        count: tables.length
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error fetching available tables', { message: dbError.message });
      throw new DatabaseError('Failed to fetch available tables', dbError);
    } finally {
      client.release();
    }
  }

  /**
   * Get restaurant statistics
   * GET /api/v1/restaurants/:restaurantId/stats
   */
  async getRestaurantStats(req: Request, res: Response): Promise<void> {
    const client = await this.pool.getClient();
    try {
      const { restaurantId } = req.params;

      // Verify restaurant exists
      const restaurant = await DatabaseQueryService.getRestaurantById(client, restaurantId);
      if (!restaurant) {
        throw new NotFoundError('Restaurant not found', { restaurantId });
      }

      // Get statistics
      const stats = await DatabaseQueryService.getRestaurantStats(client, restaurantId);

      res.json({ 
        success: true,
        data: {
          restaurant: {
            id: restaurant.id,
            name: restaurant.name,
          },
          stats
        }
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      const dbError = error instanceof Error ? error : new Error('Unknown error');
      Logger.error('Error fetching restaurant stats', { message: dbError.message });
      throw new DatabaseError('Failed to fetch restaurant statistics', dbError);
    } finally {
      client.release();
    }
  }
}

export default RestaurantController;
