// Reservation Validation Middleware
// Express-validator chains for reservation endpoints

import { body, param, query, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';
import { TableAvailabilityService } from '../services/TableAvailabilityService';

/**
 * Validate reservation creation request
 */
export function validateCreateReservation() {
  return [
    param('restaurantId')
      .isUUID()
      .withMessage('Invalid restaurant ID format'),

    body('customer_name')
      .trim()
      .notEmpty()
      .withMessage('Customer name is required')
      .isLength({ min: 2, max: 255 })
      .withMessage('Customer name must be 2-255 characters'),

    body('phone')
      .trim()
      .notEmpty()
      .withMessage('Phone number is required')
      .matches(/^[\d\s\-\+\(\)]+$/)
      .withMessage('Invalid phone number format')
      .isLength({ min: 7, max: 20 })
      .withMessage('Phone number must be 7-20 characters'),

    body('party_size')
      .isInt({ min: 1 })
      .withMessage('Party size must be at least 1'),

    body('reservation_date')
      .notEmpty()
      .withMessage('Reservation date is required')
      .custom((value) => {
        if (!TableAvailabilityService.isValidDateFormat(value)) {
          throw new Error('Invalid date format (use YYYY-MM-DD)');
        }
        return true;
      })
      .custom((value) => {
        if (!TableAvailabilityService.isFutureDate(value)) {
          throw new Error('Reservation date must be in the future');
        }
        return true;
      }),

    body('start_time')
      .notEmpty()
      .withMessage('Start time is required')
      .custom((value) => {
        if (!TableAvailabilityService.isValidTimeFormat(value)) {
          throw new Error('Invalid time format (use HH:MM)');
        }
        return true;
      }),

    body('duration_minutes')
      .isInt({ min: 1 })
      .withMessage('Duration must be at least 1 minute'),

    body('customer_email')
      .optional({ checkFalsy: true })
      .isEmail()
      .normalizeEmail()
      .withMessage('Invalid email format'),

    body('special_requests')
      .optional({ checkFalsy: true })
      .trim()
      .isLength({ max: 500 })
      .withMessage('Special requests must be under 500 characters'),

    body('table_id')
      .optional({ checkFalsy: true })
      .isUUID()
      .withMessage('Invalid table ID format'),

    // Error handling middleware
    (req: Request, res: Response, next: NextFunction) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array().map((err: any) => ({
            field: err.param,
            message: err.msg,
            value: err.value,
          })),
        });
        return;
      }
      next();
    },
  ];
}

/**
 * Validate reservation ID (UUID)
 */
export function validateReservationId() {
  return [
    param('reservationId')
      .isUUID()
      .withMessage('Invalid reservation ID format'),

    (req: Request, res: Response, next: NextFunction) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }
      next();
    },
  ];
}

/**
 * Validate reservation status update
 */
export function validateUpdateReservationStatus() {
  return [
    param('reservationId')
      .isUUID()
      .withMessage('Invalid reservation ID format'),

    body('status')
      .notEmpty()
      .withMessage('Status is required')
      .isIn(['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show'])
      .withMessage('Invalid reservation status'),

    (req: Request, res: Response, next: NextFunction) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }
      next();
    },
  ];
}

/**
 * Validate query parameters for listing reservations
 */
export function validateListReservations() {
  return [
    param('restaurantId')
      .isUUID()
      .withMessage('Invalid restaurant ID format'),

    query('date')
      .optional({ checkFalsy: true })
      .custom((value) => {
        if (!TableAvailabilityService.isValidDateFormat(value)) {
          throw new Error('Invalid date format (use YYYY-MM-DD)');
        }
        return true;
      }),

    query('status')
      .optional({ checkFalsy: true })
      .isIn(['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show'])
      .withMessage('Invalid reservation status'),

    query('limit')
      .optional({ checkFalsy: true })
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),

    query('offset')
      .optional({ checkFalsy: true })
      .isInt({ min: 0 })
      .withMessage('Offset must be 0 or greater'),

    (req: Request, res: Response, next: NextFunction) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array().map((err: any) => ({
            field: err.param,
            message: err.msg,
            value: err.value,
          })),
        });
        return;
      }
      next();
    },
  ];
}

/**
 * Validate query parameters for available time slots
 */
export function validateAvailableSlots() {
  return [
    param('restaurantId')
      .isUUID()
      .withMessage('Invalid restaurant ID format'),

    query('date')
      .notEmpty()
      .withMessage('Date is required')
      .custom((value) => {
        if (!TableAvailabilityService.isValidDateFormat(value)) {
          throw new Error('Invalid date format (use YYYY-MM-DD)');
        }
        return true;
      })
      .custom((value) => {
        if (!TableAvailabilityService.isFutureDate(value)) {
          throw new Error('Date must be in the future');
        }
        return true;
      }),

    query('partySize')
      .notEmpty()
      .withMessage('Party size is required')
      .isInt({ min: 1 })
      .withMessage('Party size must be at least 1'),

    query('duration')
      .notEmpty()
      .withMessage('Duration is required')
      .isInt({ min: 1 })
      .withMessage('Duration must be at least 1 minute'),

    (req: Request, res: Response, next: NextFunction) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array().map((err: any) => ({
            field: err.param,
            message: err.msg,
            value: err.value,
          })),
        });
        return;
      }
      next();
    },
  ];
}
