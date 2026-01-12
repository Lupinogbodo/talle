/**
 * Global Error Handler Middleware
 * Catches and processes all application errors
 * Must be registered after all other middleware and route handlers
 */

import { Request, Response, NextFunction } from 'express';
import {
  AppError,
  isAppError,
  isStandardError,
} from '../errors/CustomErrors';

/**
 * Simple logger for error handling
 */
const logError = (level: string, message: string, context?: any): void => {
  const timestamp = new Date().toISOString();
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const color = level === 'error' ? '\x1b[31m' : '\x1b[33m';
    const reset = '\x1b[0m';
    console.log(
      `${color}[${timestamp}] [${level.toUpperCase()}]${reset} ${message}`,
      context ? '\n' + JSON.stringify(context, null, 2) : ''
    );
  } else {
    console.log(JSON.stringify({ timestamp, level, message, context }));
  }
};

/**
 * Global error handler middleware
 * This should be the last middleware registered in the Express app
 */
export function globalErrorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log the error
  logErrorDetails(error, req);

  // Handle different error types
  if (isAppError(error)) {
    // Handle custom application errors
    res.status(error.statusCode).json(error.toJSON());
  } else if (isStandardError(error)) {
    // Handle standard JavaScript errors
    const appError = new AppError(
      error.message,
      'UNHANDLED_ERROR',
      500,
      process.env.NODE_ENV === 'development'
        ? { stack: error.stack }
        : undefined
    );
    res.status(500).json(appError.toJSON());
  } else {
    // Handle unknown error types
    const unknownError = new AppError(
      'An unexpected error occurred',
      'UNKNOWN_ERROR',
      500,
      process.env.NODE_ENV === 'development'
        ? { error: String(error) }
        : undefined
    );
    res.status(500).json(unknownError.toJSON());
  }
}

/**
 * Async error wrapper for route handlers
 * Wraps async route handlers to catch promise rejections
 * Usage: router.get('/path', asyncHandler(async (req, res) => { ... }))
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Log error with appropriate level and details
 */
function logErrorDetails(error: unknown, req: Request): void {
  const errorInfo = {
    method: req.method,
    path: req.path,
    query: req.query,
    timestamp: new Date().toISOString(),
  };

  if (isAppError(error)) {
    const level = error.statusCode >= 500 ? 'error' : 'warn';
    logError(level, `[${error.code}] ${error.message}`, {
      ...errorInfo,
      code: error.code,
      statusCode: error.statusCode,
      details: error.details,
    });
  } else if (isStandardError(error)) {
    logError('error', `[UNHANDLED_ERROR] ${error.message}`, {
      ...errorInfo,
      stack: error.stack,
    });
  } else {
    logError('error', '[UNKNOWN_ERROR] An unexpected error occurred', {
      ...errorInfo,
      error: String(error),
    });
  }
}

/**
 * 404 Not Found handler
 * Should be registered after all other route handlers
 */
export function notFoundHandler(req: Request, res: Response): void {
  logError('warn', '404 Not Found', {
    method: req.method,
    path: req.path,
  });

  res.status(404).json({
    error: {
      message: 'Route not found',
      code: 'NOT_FOUND',
      details: {
        method: req.method,
        path: req.path,
      },
      timestamp: new Date(),
    },
  });
}
