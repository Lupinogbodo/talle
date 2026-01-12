// Input validation middleware for restaurants and tables

import { body, param, query, ValidationChain } from 'express-validator';

/**
 * Validate restaurant creation request
 */
export const validateCreateRestaurant = (): ValidationChain[] => [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Restaurant name is required')
    .isLength({ min: 2, max: 255 })
    .withMessage('Restaurant name must be between 2 and 255 characters'),

  body('address')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Address must not exceed 500 characters'),

  body('city')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('City must not exceed 100 characters'),

  body('phone')
    .optional()
    .trim()
    .matches(/^[\d\-\+\(\)\s]+$/)
    .withMessage('Invalid phone number format'),

  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Invalid email format'),

  body('opening_time')
    .trim()
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Opening time must be in HH:MM format (00:00-23:59)'),

  body('closing_time')
    .trim()
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Closing time must be in HH:MM format (00:00-23:59)'),

  body('opening_time')
    .custom((openingTime, { req }) => {
      if (openingTime >= req.body.closing_time) {
        throw new Error('Opening time must be before closing time');
      }
      return true;
    }),

  body('total_tables')
    .isInt({ min: 1 })
    .withMessage('Total tables must be greater than 0'),

  body('capacity')
    .isInt({ min: 1 })
    .withMessage('Capacity must be greater than 0'),

  body('capacity')
    .custom((capacity, { req }) => {
      if (capacity < req.body.total_tables) {
        throw new Error('Capacity must be at least equal to total tables');
      }
      return true;
    }),
];

/**
 * Validate add table request
 */
export const validateAddTable = (): ValidationChain[] => [
  param('restaurantId')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),

  body('table_number')
    .isInt({ min: 1 })
    .withMessage('Table number must be a positive integer'),

  body('capacity')
    .isInt({ min: 1, max: 20 })
    .withMessage('Table capacity must be between 1 and 20'),

  body('location')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Location must not exceed 100 characters'),
];

/**
 * Validate restaurant ID parameter
 */
export const validateRestaurantId = (): ValidationChain[] => [
  param('restaurantId')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
];

/**
 * Validate available tables query
 */
export const validateAvailableTablesQuery = (): ValidationChain[] => [
  param('restaurantId')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),

  query('capacity')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Capacity must be between 1 and 20'),
];

export default {
  validateCreateRestaurant,
  validateAddTable,
  validateRestaurantId,
  validateAvailableTablesQuery,
};
