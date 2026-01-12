/**
 * Custom Error Classes
 * Provides typed error handling throughout the application
 */

export interface ErrorDetails {
  [key: string]: any;
}

/**
 * Base Application Error
 * All custom errors extend this class
 */
export class AppError extends Error {
  public code: string;
  public statusCode: number;
  public details?: ErrorDetails;
  public timestamp: Date;

  constructor(message: string, code: string, statusCode: number, details?: ErrorDetails) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = new Date();

    // Maintain proper prototype chain
    Object.setPrototypeOf(this, AppError.prototype);
  }

  toJSON() {
    return {
      error: {
        message: this.message,
        code: this.code,
        details: this.details,
        timestamp: this.timestamp,
      },
    };
  }
}

/**
 * Validation Error (400 Bad Request)
 * Thrown when input validation fails
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(message, 'VALIDATION_ERROR', 400, details);
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

/**
 * Not Found Error (404 Not Found)
 * Thrown when a resource is not found
 */
export class NotFoundError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(message, 'NOT_FOUND', 404, details);
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

/**
 * Conflict Error (409 Conflict)
 * Thrown when there's a conflict (e.g., double-booking, duplicate entry)
 */
export class ConflictError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(message, 'CONFLICT', 409, details);
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}

/**
 * Unauthorized Error (401 Unauthorized)
 * Thrown when authentication fails
 */
export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized', details?: ErrorDetails) {
    super(message, 'UNAUTHORIZED', 401, details);
    Object.setPrototypeOf(this, UnauthorizedError.prototype);
  }
}

/**
 * Forbidden Error (403 Forbidden)
 * Thrown when user lacks permissions
 */
export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden', details?: ErrorDetails) {
    super(message, 'FORBIDDEN', 403, details);
    Object.setPrototypeOf(this, ForbiddenError.prototype);
  }
}

/**
 * Internal Server Error (500 Internal Server Error)
 * Thrown for unrecoverable internal errors
 */
export class InternalServerError extends AppError {
  constructor(message: string = 'Internal server error', details?: ErrorDetails) {
    super(message, 'INTERNAL_SERVER_ERROR', 500, details);
    Object.setPrototypeOf(this, InternalServerError.prototype);
  }
}

/**
 * Database Error (500 Internal Server Error)
 * Thrown for database operation failures
 */
export class DatabaseError extends AppError {
  public originalError: Error;

  constructor(message: string, originalError: Error, details?: ErrorDetails) {
    super(message, 'DATABASE_ERROR', 500, details);
    this.originalError = originalError;
    Object.setPrototypeOf(this, DatabaseError.prototype);
  }

  toJSON() {
    return {
      error: {
        message: this.message,
        code: this.code,
        details: this.details,
        timestamp: this.timestamp,
        // Include original error message for debugging (in development only)
        originalError: process.env.NODE_ENV === 'development' ? this.originalError.message : undefined,
      },
    };
  }
}

/**
 * Type guard to check if an error is an AppError
 */
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/**
 * Type guard to check if an error is a standard Error
 */
export function isStandardError(error: unknown): error is Error {
  return error instanceof Error;
}
