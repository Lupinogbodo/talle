// Restaurant Routes
// API endpoints for restaurant management

import { Router, Request, Response } from 'express';
import RestaurantController from '../controllers/RestaurantController';
import {
  validateCreateRestaurant,
  validateAddTable,
  validateRestaurantId,
  validateAvailableTablesQuery,
} from '../middleware/validateRestaurant';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();
const controller = new RestaurantController();

/**
 * @swagger
 * /restaurants:
 *   post:
 *     tags:
 *       - Restaurants
 *     summary: Create a new restaurant
 *     description: Creates a new restaurant with validation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Restaurant'
 *     responses:
 *       201:
 *         description: Restaurant created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/',
  validateCreateRestaurant(),
  asyncHandler((req: Request, res: Response) => controller.createRestaurant(req, res))
);

/**
 * @swagger
 * /restaurants:
 *   get:
 *     tags:
 *       - Restaurants
 *     summary: Get all restaurants
 *     description: Retrieve a list of all restaurants
 *     responses:
 *       200:
 *         description: List of restaurants
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Restaurant'
 *                 count:
 *                   type: integer
 */
router.get(
  '/',
  asyncHandler((req: Request, res: Response) => controller.getAllRestaurants(req, res))
);

/**
 * @swagger
 * /restaurants/{restaurantId}:
 *   get:
 *     tags:
 *       - Restaurants
 *     summary: Get restaurant details with tables
 *     description: Retrieve detailed information about a specific restaurant including all tables
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant unique identifier
 *     responses:
 *       200:
 *         description: Restaurant details with tables
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/:restaurantId',
  validateRestaurantId(),
  asyncHandler((req: Request, res: Response) => controller.getRestaurantDetails(req, res))
);

/**
 * @swagger
 * /restaurants/{restaurantId}/tables:
 *   post:
 *     tags:
 *       - Restaurants
 *     summary: Add a table to a restaurant
 *     description: Create a new table for a specific restaurant
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant unique identifier
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Table'
 *     responses:
 *       201:
 *         description: Table created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/:restaurantId/tables',
  validateAddTable(),
  asyncHandler((req: Request, res: Response) => controller.addTableToRestaurant(req, res))
);

/**
 * @swagger
 * /restaurants/{restaurantId}/tables/available:
 *   get:
 *     tags:
 *       - Restaurants
 *     summary: Get available tables
 *     description: Get available tables for a specific date, time, and party size
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant unique identifier
 *       - in: query
 *         name: date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: Reservation date (YYYY-MM-DD)
 *       - in: query
 *         name: time
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^([0-1][0-9]|2[0-3]):[0-5][0-9]$'
 *         description: Start time (HH:MM)
 *       - in: query
 *         name: partySize
 *         required: true
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Number of guests
 *       - in: query
 *         name: duration
 *         required: true
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Duration in minutes
 *     responses:
 *       200:
 *         description: Available tables
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/:restaurantId/tables/available',
  validateAvailableTablesQuery(),
  asyncHandler((req: Request, res: Response) => controller.getAvailableTables(req, res))
);

/**
 * @swagger
 * /restaurants/{restaurantId}/stats:
 *   get:
 *     tags:
 *       - Restaurants
 *     summary: Get restaurant statistics
 *     description: Get statistics and metrics for a specific restaurant
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant unique identifier
 *     responses:
 *       200:
 *         description: Restaurant statistics
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/:restaurantId/stats',
  validateRestaurantId(),
  asyncHandler((req: Request, res: Response) => controller.getRestaurantStats(req, res))
);

export default router;
