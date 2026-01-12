// Reservation Routes
// Defines all reservation-related HTTP routes

import { Router } from 'express';
import { ReservationController } from '../controllers/ReservationController';
import {
  validateCreateReservation,
  validateReservationId,
  validateUpdateReservationStatus,
  validateListReservations,
  validateAvailableSlots,
} from '../middleware/validateReservation';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();
const controller = new ReservationController();

/**
 * @swagger
 * /restaurants/{restaurantId}/reservations:
 *   post:
 *     tags:
 *       - Reservations
 *     summary: Create a new reservation
 *     description: Creates a new reservation with automatic table assignment and double-booking prevention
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
 *             $ref: '#/components/schemas/Reservation'
 *     responses:
 *       201:
 *         description: Reservation created successfully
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
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: No available tables for the requested time slot
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/restaurants/:restaurantId/reservations',
  validateCreateReservation(),
  asyncHandler((req: any, res: any) => controller.createReservation(req, res))
);

/**
 * @swagger
 * /restaurants/{restaurantId}/reservations:
 *   get:
 *     tags:
 *       - Reservations
 *     summary: List restaurant reservations
 *     description: Get all reservations for a restaurant with filtering and pagination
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
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter by reservation date (YYYY-MM-DD)
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, checked_in, completed, cancelled, no_show]
 *         description: Filter by reservation status
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 100
 *         description: Results per page
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *         description: Number of results to skip
 *     responses:
 *       200:
 *         description: List of reservations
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
 *                     $ref: '#/components/schemas/Reservation'
 *                 count:
 *                   type: integer
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/restaurants/:restaurantId/reservations',
  validateListReservations(),
  asyncHandler((req: any, res: any) => controller.getRestaurantReservations(req, res))
);

/**
 * @swagger
 * /restaurants/{restaurantId}/available-slots:
 *   get:
 *     tags:
 *       - Availability
 *     summary: Get available time slots
 *     description: Get available time slots for a restaurant based on party size and duration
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
 *         description: Reservation duration in minutes
 *       - in: query
 *         name: bufferMinutes
 *         schema:
 *           type: integer
 *           default: 15
 *         description: Buffer time between reservations in minutes
 *     responses:
 *       200:
 *         description: Available time slots
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     availableSlots:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/AvailableSlot'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/restaurants/:restaurantId/available-slots',
  validateAvailableSlots(),
  asyncHandler((req: any, res: any) => controller.getAvailableSlots(req, res))
);

/**
 * @swagger
 * /reservations/{reservationId}:
 *   get:
 *     tags:
 *       - Reservations
 *     summary: Get reservation details
 *     description: Get detailed information about a specific reservation
 *     parameters:
 *       - in: path
 *         name: reservationId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Reservation unique identifier
 *     responses:
 *       200:
 *         description: Reservation details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Reservation not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/reservations/:reservationId',
  validateReservationId(),
  asyncHandler((req: any, res: any) => controller.getReservationById(req, res))
);

/**
 * @swagger
 * /reservations/{reservationId}:
 *   put:
 *     tags:
 *       - Reservations
 *     summary: Update reservation status
 *     description: Update the status of an existing reservation
 *     parameters:
 *       - in: path
 *         name: reservationId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Reservation unique identifier
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending, confirmed, checked_in, completed, cancelled, no_show]
 *                 description: New reservation status
 *     responses:
 *       200:
 *         description: Reservation updated successfully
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
 *       404:
 *         description: Reservation not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put(
  '/reservations/:reservationId',
  validateUpdateReservationStatus(),
  asyncHandler((req: any, res: any) => controller.updateReservationStatus(req, res))
);

/**
 * @swagger
 * /reservations/{reservationId}:
 *   delete:
 *     tags:
 *       - Reservations
 *     summary: Cancel a reservation
 *     description: Cancel an existing reservation
 *     parameters:
 *       - in: path
 *         name: reservationId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Reservation unique identifier
 *     responses:
 *       200:
 *         description: Reservation cancelled successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Reservation not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete(
  '/reservations/:reservationId',
  validateReservationId(),
  asyncHandler((req: any, res: any) => controller.cancelReservation(req, res))
);

export default router;
