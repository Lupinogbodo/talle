# Error Handling System

## Overview

The application implements a centralized, consistent error handling system with:
- Custom error classes for different scenarios
- Global error handler middleware
- Structured error response format
- Environment-aware logging (console in dev, JSON in prod)
- Database error handling
- Type-safe error checking

---

## Error Classes

### AppError (Base Class)
Base error class that all application errors extend.

**Properties:**
- `message: string` - Human-readable error message
- `code: string` - Machine-readable error code
- `statusCode: number` - HTTP status code
- `details?: ErrorDetails` - Additional error context
- `timestamp: Date` - When the error occurred

**Example:**
```typescript
const error = new AppError('Something went wrong', 'CUSTOM_ERROR', 500, {
  reason: 'Operation failed',
});
```

---

### ValidationError (400 Bad Request)
Thrown when input validation fails (invalid data types, format, etc).

**HTTP Status:** 400
**Error Code:** VALIDATION_ERROR

**Example:**
```typescript
throw new ValidationError('Invalid phone number format', {
  field: 'phone',
  value: '+1234',
  pattern: '^[\\d\\s\\-\\+\\(\\)]+$',
});
```

**Response:**
```json
{
  "error": {
    "message": "Invalid phone number format",
    "code": "VALIDATION_ERROR",
    "details": {
      "field": "phone",
      "value": "+1234",
      "pattern": "^[\\d\\s\\-\\+\\(\\)]+$"
    },
    "timestamp": "2026-01-10T14:30:00.000Z"
  }
}
```

---

### NotFoundError (404 Not Found)
Thrown when a requested resource cannot be found.

**HTTP Status:** 404
**Error Code:** NOT_FOUND

**Example:**
```typescript
const reservation = await getReservation(id);
if (!reservation) {
  throw new NotFoundError('Reservation not found', {
    reservationId: id,
  });
}
```

**Response:**
```json
{
  "error": {
    "message": "Reservation not found",
    "code": "NOT_FOUND",
    "details": {
      "reservationId": "550e8400-e29b-41d4-a716-446655440000"
    },
    "timestamp": "2026-01-10T14:30:00.000Z"
  }
}
```

---

### ConflictError (409 Conflict)
Thrown when there's a conflict (double-booking, duplicate entry, etc).

**HTTP Status:** 409
**Error Code:** CONFLICT

**Example:**
```typescript
const conflictingReservations = await checkConflicts(tableId, date, time);
if (conflictingReservations.length > 0) {
  throw new ConflictError('Table not available for selected time', {
    conflictingReservations: conflictingReservations.map(r => ({
      id: r.id,
      startTime: r.start_time,
      endTime: r.end_time,
    })),
    availableAfter: '20:30',
  });
}
```

**Response:**
```json
{
  "error": {
    "message": "Table not available for selected time",
    "code": "CONFLICT",
    "details": {
      "conflictingReservations": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440000",
          "startTime": "19:00",
          "endTime": "20:30"
        }
      ],
      "availableAfter": "20:30"
    },
    "timestamp": "2026-01-10T14:30:00.000Z"
  }
}
```

---

### UnauthorizedError (401 Unauthorized)
Thrown when authentication fails.

**HTTP Status:** 401
**Error Code:** UNAUTHORIZED

**Example:**
```typescript
if (!req.user) {
  throw new UnauthorizedError('Authentication required');
}
```

---

### ForbiddenError (403 Forbidden)
Thrown when user lacks permissions.

**HTTP Status:** 403
**Error Code:** FORBIDDEN

**Example:**
```typescript
if (!userCanEditRestaurant(user, restaurantId)) {
  throw new ForbiddenError('You do not have permission to edit this restaurant');
}
```

---

### InternalServerError (500 Internal Server Error)
Thrown for unrecoverable internal errors.

**HTTP Status:** 500
**Error Code:** INTERNAL_SERVER_ERROR

**Example:**
```typescript
try {
  await processPayment(order);
} catch (error) {
  throw new InternalServerError('Payment processing failed', {
    orderId: order.id,
  });
}
```

---

### DatabaseError (500 Internal Server Error)
Thrown for database operation failures.

**HTTP Status:** 500
**Error Code:** DATABASE_ERROR

**Properties:**
- Extends `AppError`
- `originalError: Error` - The original database error

**Example:**
```typescript
try {
  await client.query('SELECT * FROM users WHERE id = $1', [userId]);
} catch (error) {
  throw new DatabaseError('Failed to fetch user', error, {
    userId,
  });
}
```

---

## Error Handler Middleware

### Global Error Handler
The global error handler is registered as the last middleware in the Express app. It catches all errors and formats them consistently.

**Location:** `src/middleware/errorHandler.ts`

**Registration:** `src/app.ts` (must be last)

**How it works:**
1. Catches all errors (from routes, other middleware, async handlers)
2. Logs the error with appropriate level
3. Formats the error response
4. Sends JSON response to client

### Async Error Wrapper
Use `asyncHandler()` to wrap async route handlers and automatically catch promise rejections.

**Usage:**
```typescript
import { asyncHandler } from '../middleware/errorHandler';

router.get('/path/:id', asyncHandler(async (req, res) => {
  const item = await getItem(req.params.id);
  if (!item) {
    throw new NotFoundError('Item not found');
  }
  res.json({ data: item });
}));
```

Without `asyncHandler()`, unhandled promise rejections won't be caught by the global error handler.

---

## Error Response Format

All errors follow a consistent format:

```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "MACHINE_READABLE_CODE",
    "details": {
      "field": "value",
      "additionalContext": "..."
    },
    "timestamp": "2026-01-10T14:30:00.000Z"
  }
}
```

**Fields:**
- **message** (string): User-friendly error description
- **code** (string): Machine-readable error code for error handling logic
- **details** (object, optional): Additional context about the error
- **timestamp** (ISO 8601): When the error occurred

---

## Logging

The error handling system includes environment-aware logging:

### Development Mode
- Pretty-printed console output with colors
- Includes full stack traces
- Formatted for readability

**Example output:**
```
[2026-01-10T14:30:00.000Z] [ERROR] [VALIDATION_ERROR] Invalid input data
{
  "method": "POST",
  "path": "/api/v1/restaurants/xxx/reservations",
  "code": "VALIDATION_ERROR",
  "statusCode": 400,
  "details": {...}
}
```

### Production Mode
- JSON formatted output (one JSON object per line)
- No stack traces
- Optimized for log aggregation services

**Example output:**
```json
{"timestamp":"2026-01-10T14:30:00.000Z","level":"error","message":"[DATABASE_ERROR] Failed to execute query","context":{"method":"GET","path":"/api/v1/restaurants/xxx"}}
```

---

## Usage Examples

### Example 1: Validation Error
```typescript
import { ValidationError } from '../errors/CustomErrors';

function validateReservation(data: any) {
  if (!data.customer_name || data.customer_name.length < 2) {
    throw new ValidationError('Invalid customer name', {
      field: 'customer_name',
      minLength: 2,
      received: data.customer_name?.length || 0,
    });
  }
  
  if (!data.phone || !/^[\d\s\-\+\(\)]+$/.test(data.phone)) {
    throw new ValidationError('Invalid phone format', {
      field: 'phone',
      pattern: '^[\\d\\s\\-\\+\\(\\)]+$',
      received: data.phone,
    });
  }
}
```

### Example 2: Not Found Error
```typescript
import { NotFoundError } from '../errors/CustomErrors';
import { asyncHandler } from '../middleware/errorHandler';

router.get('/reservations/:id', asyncHandler(async (req, res) => {
  const reservation = await getReservation(req.params.id);
  
  if (!reservation) {
    throw new NotFoundError('Reservation not found', {
      reservationId: req.params.id,
    });
  }
  
  res.json({ data: reservation });
}));
```

### Example 3: Conflict Error
```typescript
import { ConflictError } from '../errors/CustomErrors';

async function createReservation(data: any) {
  const conflicts = await checkTableConflicts(
    data.table_id,
    data.reservation_date,
    data.start_time,
    data.end_time
  );
  
  if (conflicts.length > 0) {
    throw new ConflictError('Table already booked for this time', {
      requestedSlot: {
        startTime: data.start_time,
        endTime: data.end_time,
      },
      conflictingReservations: conflicts.map(c => ({
        id: c.id,
        startTime: c.start_time,
        endTime: c.end_time,
      })),
    });
  }
  
  return createNewReservation(data);
}
```

### Example 4: Database Error
```typescript
import { DatabaseError } from '../errors/CustomErrors';

async function getUserCount() {
  try {
    const result = await client.query('SELECT COUNT(*) FROM users');
    return parseInt(result.rows[0].count, 10);
  } catch (error) {
    throw new DatabaseError('Failed to count users', error as Error, {
      query: 'SELECT COUNT(*) FROM users',
    });
  }
}
```

### Example 5: Using Async Handler
```typescript
import { asyncHandler } from '../middleware/errorHandler';

router.get('/items/:id', asyncHandler(async (req, res) => {
  // This error will be caught automatically
  const item = await getItem(req.params.id);
  
  if (!item) {
    throw new NotFoundError('Item not found');
  }
  
  res.json({ data: item });
}));

// Without asyncHandler, this would crash the server:
router.get('/items/:id', async (req, res) => {
  const item = await getItem(req.params.id); // Error not caught!
  res.json({ data: item });
});
```

---

## Error Type Checking

Use type guards to check error types:

```typescript
import { isAppError, isStandardError } from '../errors/CustomErrors';

function handleError(error: unknown) {
  if (isAppError(error)) {
    console.log('Custom app error:', error.code, error.message);
  } else if (isStandardError(error)) {
    console.log('Standard JavaScript error:', error.message);
  } else {
    console.log('Unknown error:', error);
  }
}
```

---

## HTTP Status Codes

| Error Class | HTTP Status | Use Case |
|---|---|---|
| ValidationError | 400 | Invalid input data |
| UnauthorizedError | 401 | Authentication failed |
| ForbiddenError | 403 | Insufficient permissions |
| NotFoundError | 404 | Resource not found |
| ConflictError | 409 | Conflict (double-booking, duplicate) |
| InternalServerError | 500 | Unexpected server error |
| DatabaseError | 500 | Database operation failed |

---

## Best Practices

### 1. Always Use Specific Error Classes
```typescript
// Good
throw new NotFoundError('User not found', { userId });

// Bad
res.status(404).json({ error: 'Not found' });
```

### 2. Include Relevant Details
```typescript
// Good
throw new ConflictError('Email already exists', {
  email: user.email,
  existingUserId: existingUser.id,
});

// Bad
throw new ConflictError('Email already exists');
```

### 3. Wrap Async Handlers
```typescript
// Good
router.get('/users/:id', asyncHandler(async (req, res) => {
  const user = await getUser(req.params.id);
  res.json({ data: user });
}));

// Bad (errors won't be caught)
router.get('/users/:id', async (req, res) => {
  const user = await getUser(req.params.id);
  res.json({ data: user });
});
```

### 4. Handle Database Errors
```typescript
// Good
try {
  await query('DELETE FROM users WHERE id = $1', [userId]);
} catch (error) {
  throw new DatabaseError('Failed to delete user', error as Error, { userId });
}

// Bad
await query('DELETE FROM users WHERE id = $1', [userId]); // Error propagates
```

### 5. Validate Input Early
```typescript
// Good
if (!data.email || !data.email.includes('@')) {
  throw new ValidationError('Invalid email format', {
    field: 'email',
    received: data.email,
  });
}

// Bad - let database handle it
const user = await createUser(data); // Could fail mysteriously
```

---

## Integration Checklist

- [x] Custom error classes defined in `src/errors/CustomErrors.ts`
- [x] Global error handler in `src/middleware/errorHandler.ts`
- [x] Error handler registered in `src/app.ts` (last middleware)
- [x] 404 handler registered before error handler
- [x] Async handlers wrapped with `asyncHandler()`
- [x] Validation errors thrown with details
- [x] Database errors wrapped and logged
- [x] Consistent error response format
- [x] Environment-aware logging
- [x] Type guards for error checking

---

## Testing Error Handling

### Test Validation Errors
```bash
curl -X POST "http://localhost:3000/api/v1/restaurants/xxx/reservations" \
  -H "Content-Type: application/json" \
  -d '{"customer_name": "J"}' # Too short

# Should get 400 with ValidationError
```

### Test Not Found
```bash
curl "http://localhost:3000/api/v1/reservations/invalid-uuid"

# Should get 404 with NotFoundError
```

### Test Conflict
```bash
# Create two reservations at same time for same table
# Should get 409 with ConflictError
```

### Test 404 Handler
```bash
curl "http://localhost:3000/api/v1/nonexistent-route"

# Should get 404 with NOT_FOUND error
```

---

## Environment Variables

- `NODE_ENV`: Set to `production` for JSON logging, otherwise pretty-print
  - Development: `NODE_ENV=development`
  - Production: `NODE_ENV=production`

---

## Related Files

- [src/errors/CustomErrors.ts](src/errors/CustomErrors.ts) - Error class definitions
- [src/middleware/errorHandler.ts](src/middleware/errorHandler.ts) - Error handler middleware
- [src/services/Logger.ts](src/services/Logger.ts) - Logger service
- [src/app.ts](src/app.ts) - Express app setup with error handlers

