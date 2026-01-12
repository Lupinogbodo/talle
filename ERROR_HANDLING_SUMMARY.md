# Centralized Error Handling Implementation Summary

## What Has Been Implemented

### 1. Custom Error Classes
**Location:** `src/errors/CustomErrors.ts`

**Classes Created:**
- `AppError` - Base error class with code, statusCode, details, timestamp
- `ValidationError` - 400 Bad Request (invalid input)
- `NotFoundError` - 404 Not Found (resource missing)
- `ConflictError` - 409 Conflict (double-booking, duplicates)
- `UnauthorizedError` - 401 Unauthorized (auth failed)
- `ForbiddenError` - 403 Forbidden (insufficient permissions)
- `InternalServerError` - 500 Internal Server Error
- `DatabaseError` - 500 with original error context

**Features:**
- ✅ Type-safe error inheritance
- ✅ Structured error details
- ✅ Consistent JSON serialization (`toJSON()`)
- ✅ Type guards (`isAppError()`, `isStandardError()`)

---

### 2. Global Error Handler Middleware
**Location:** `src/middleware/errorHandler.ts`

**Functions:**
- `globalErrorHandler()` - Main error handler (catches all errors)
- `asyncHandler()` - Wrapper for async route handlers
- `notFoundHandler()` - 404 handler for unknown routes

**Features:**
- ✅ Catches all error types
- ✅ Consistent error response formatting
- ✅ Environment-aware logging (dev vs production)
- ✅ Error logging with context (method, path, query, stack)
- ✅ Separate log levels (warn for 4xx, error for 5xx)

**Integration:**
- Registered as last middleware in `src/app.ts`
- Handles all unhandled errors and promise rejections
- Provides 404 response for unknown routes

---

### 3. Logger Service
**Location:** `src/services/Logger.ts`

**Features:**
- ✅ Singleton pattern
- ✅ Environment-aware output
  - **Development:** Pretty-printed with ANSI colors
  - **Production:** JSON formatted (one object per line)
- ✅ Log levels: debug, info, warn, error
- ✅ Context support for structured logging
- ✅ Automatic timestamp generation

**Usage:**
```typescript
const logger = Logger.getInstance();
logger.error('Something went wrong', { userId, operation: 'delete' });
```

---

### 4. Error Response Format
**Consistent across all errors:**

```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "MACHINE_READABLE_ERROR_CODE",
    "details": {
      "field": "value",
      "additionalContext": "..."
    },
    "timestamp": "2026-01-10T14:30:00.000Z"
  }
}
```

**HTTP Status Mapping:**
| Error Class | Status | Use Case |
|---|---|---|
| ValidationError | 400 | Invalid input |
| UnauthorizedError | 401 | Authentication failed |
| ForbiddenError | 403 | Insufficient permissions |
| NotFoundError | 404 | Resource missing |
| ConflictError | 409 | Double-booking, duplicate |
| InternalServerError | 500 | Unexpected error |
| DatabaseError | 500 | Database operation failed |

---

### 5. Database Error Handling
**Graceful database error handling:**

```typescript
try {
  await query(sql, params);
} catch (error) {
  throw new DatabaseError('Failed to execute query', error, { sql, params });
}
```

**Features:**
- ✅ Wraps database errors with context
- ✅ Preserves original error for debugging
- ✅ Hides sensitive details in production
- ✅ Provides useful information for development

---

### 6. Logging Integration
**Development Mode:**
```
[2026-01-10T14:30:00.000Z] [ERROR] [VALIDATION_ERROR] Invalid input
{
  "method": "POST",
  "path": "/api/v1/restaurants/xxx/reservations",
  "code": "VALIDATION_ERROR",
  "statusCode": 400
}
```

**Production Mode:**
```json
{"timestamp":"2026-01-10T14:30:00.000Z","level":"error","message":"[DATABASE_ERROR] Query failed","context":{"method":"GET"}}
```

**Log Levels:**
- `debug` - Development only, request details
- `info` - General information
- `warn` - Warnings (4xx errors, unusual conditions)
- `error` - Errors (5xx, unhandled exceptions)

---

## Files Modified/Created

| File | Type | Changes |
|---|---|---|
| [src/errors/CustomErrors.ts](src/errors/CustomErrors.ts) | NEW | Custom error classes with type guards |
| [src/middleware/errorHandler.ts](src/middleware/errorHandler.ts) | MODIFIED | Global error handler, async wrapper, 404 handler |
| [src/services/Logger.ts](src/services/Logger.ts) | MODIFIED | Singleton logger with environment awareness |
| [src/app.ts](src/app.ts) | MODIFIED | Registered error handlers and request logging |
| [ERROR_HANDLING.md](ERROR_HANDLING.md) | NEW | Complete error handling documentation |
| [ERROR_HANDLING_MIGRATION.md](ERROR_HANDLING_MIGRATION.md) | NEW | Before/after examples and migration guide |

---

## Usage Examples

### Example 1: Validation Error
```typescript
import { ValidationError } from '../errors/CustomErrors';

if (!email || !email.includes('@')) {
  throw new ValidationError('Invalid email format', {
    field: 'email',
    received: email,
  });
}
```

### Example 2: Not Found Error
```typescript
import { NotFoundError } from '../errors/CustomErrors';

const user = await getUser(id);
if (!user) {
  throw new NotFoundError('User not found', { userId: id });
}
```

### Example 3: Conflict Error
```typescript
import { ConflictError } from '../errors/CustomErrors';

const existing = await getByEmail(email);
if (existing) {
  throw new ConflictError('Email already registered', {
    email,
    existingUserId: existing.id,
  });
}
```

### Example 4: Async Handler Wrapper
```typescript
import { asyncHandler } from '../middleware/errorHandler';

router.get('/users/:id', asyncHandler(async (req, res) => {
  const user = await getUser(req.params.id);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  res.json({ data: user });
}));
```

### Example 5: Database Error Handling
```typescript
import { DatabaseError } from '../errors/CustomErrors';

try {
  await client.query(sql, params);
} catch (error) {
  throw new DatabaseError('Query failed', error as Error, { sql });
}
```

---

## Key Benefits

### For Development
✅ **Less Boilerplate**
- No manual try-catch blocks in every route
- No manual res.status().json() calls
- No manual error logging

✅ **Better Debugging**
- Structured error details
- Full error context (method, path, params)
- Stack traces in development mode
- Environment-specific logging

✅ **Faster Development**
- Throw errors instead of manual checks
- Automatic response formatting
- Consistent patterns across codebase

### For Production
✅ **Reliable Error Handling**
- No unhandled promise rejections
- Graceful database error handling
- Proper HTTP status codes
- Structured JSON logging

✅ **Better Observability**
- All errors logged with full context
- Machine-readable error codes
- Timestamps on all errors
- Production-safe error details

✅ **Easier Monitoring**
- JSON logs work with log aggregation (ELK, Splunk, etc.)
- Machine-readable error codes for filtering/alerting
- Consistent format across all errors
- No sensitive data exposure

---

## Integration Checklist

- [x] Custom error classes created (`src/errors/CustomErrors.ts`)
- [x] Global error handler implemented (`src/middleware/errorHandler.ts`)
- [x] Async handler wrapper provided (`asyncHandler()`)
- [x] Logger service created (`src/services/Logger.ts`)
- [x] Error handlers registered in app (`src/app.ts`)
- [x] 404 handler implemented (`notFoundHandler()`)
- [x] Environment-aware logging configured
- [x] Consistent error response format defined
- [x] Type guards for error checking
- [x] Documentation complete

---

## Next Steps (Optional Enhancements)

### 1. Update Existing Routes
Use the migration guide to convert existing routes to use error classes.

**Current state:**
- Error handling system is in place and functional
- New routes can use it immediately
- Old routes still work (can be migrated gradually)

**To migrate a route:**
1. Import error classes
2. Wrap handler with `asyncHandler()`
3. Replace manual error handling with throws
4. Remove try-catch blocks

### 2. Add Error Tracking Service
Integrate with services like Sentry for production error tracking.

```typescript
// In globalErrorHandler
if (process.env.NODE_ENV === 'production') {
  Sentry.captureException(error);
}
```

### 3. Custom Error Handlers by Type
Add specialized handlers for specific error types.

```typescript
if (error instanceof DatabaseError) {
  logError('error', 'Database error:', error);
  Sentry.captureException(error);
}
```

### 4. Request Context Logging
Add request ID tracking for distributed tracing.

```typescript
const requestId = req.id || uuid();
logError('error', message, { requestId, ...context });
```

---

## Testing

### Manual Testing
```bash
# Test validation error
curl -X POST http://localhost:3000/api/v1/restaurants/xxx/reservations \
  -H "Content-Type: application/json" \
  -d '{"customer_name": "J"}' # Too short

# Expected: 400 with ValidationError

# Test not found
curl http://localhost:3000/api/v1/reservations/invalid-id

# Expected: 404 with NotFoundError

# Test 404 route
curl http://localhost:3000/api/v1/nonexistent

# Expected: 404 with NOT_FOUND error code
```

### Verify Error Format
```bash
curl -s http://localhost:3000/api/v1/reservations/invalid-id | jq '.error'

# Should output:
# {
#   "message": "...",
#   "code": "NOT_FOUND",
#   "details": {...},
#   "timestamp": "2026-01-10T14:30:00.000Z"
# }
```

---

## Documentation References

- [ERROR_HANDLING.md](ERROR_HANDLING.md) - Complete error handling guide
- [ERROR_HANDLING_MIGRATION.md](ERROR_HANDLING_MIGRATION.md) - Migration examples
- [src/errors/CustomErrors.ts](src/errors/CustomErrors.ts) - Error class definitions
- [src/middleware/errorHandler.ts](src/middleware/errorHandler.ts) - Handler implementation
- [src/services/Logger.ts](src/services/Logger.ts) - Logger implementation

---

## Configuration

### Environment Variables
- `NODE_ENV` - Set to `production` for JSON logging
  - Default: `development` (pretty-printed logs)
  - Production: JSON formatted logs

### Log Output
- **Development:** Console with ANSI colors
- **Production:** JSON formatted (suitable for log aggregation)

---

## Summary

A complete, production-ready error handling system has been implemented with:
- ✅ Type-safe custom error classes
- ✅ Global error handler middleware
- ✅ Consistent error response format
- ✅ Environment-aware logging
- ✅ Database error handling
- ✅ Comprehensive documentation
- ✅ Migration guides for existing code

The system is fully functional and ready for immediate use in new routes. Existing routes can be migrated gradually using the provided guides.

