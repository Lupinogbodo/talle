# Table Availability Service Integration Guide

## What Was Created

A complete, production-ready **TableAvailabilityService** for checking restaurant table availability. The service considers:

✅ Table capacity requirements
✅ Existing reservations (conflicts)
✅ Configurable buffer time between bookings
✅ Restaurant operating hours
✅ Reservation status (pending, confirmed, checked-in)

## Files Created

| File | Purpose | Status |
|------|---------|--------|
| `src/services/TableAvailabilityService.ts` | Main service (400+ lines) | ✅ Ready |
| `src/examples/TableAvailabilityServiceExample.ts` | 6 working examples | ✅ Ready |
| `TABLE_AVAILABILITY_SERVICE.md` | Comprehensive documentation | ✅ Ready |
| `TABLE_AVAILABILITY_SUMMARY.md` | Implementation summary | ✅ Ready |
| `TABLE_AVAILABILITY_QUICK_REF.md` | Quick reference guide | ✅ Ready |

## Key Features

### 1. Core Functionality

**checkAvailability()** - Find available tables for a reservation
```typescript
const result = await TableAvailabilityService.checkAvailability(
  client,
  restaurantId,
  4,              // party size
  '2024-01-20',   // date
  '19:00',        // start time
  120,            // duration (minutes)
  15              // buffer time (minutes)
);
```

**Returns:**
- List of available tables with details
- Table capacity, location, remaining seats
- Available from/until times
- Total tables checked

### 2. Schedule Viewing

**getTableAvailabilitySchedule()** - See all booked times for a table
```typescript
const schedule = await TableAvailabilityService.getTableAvailabilitySchedule(
  client,
  tableId,
  '2024-01-20'
);
// Returns: [{ timeSlot, startTime, endTime, isAvailable }, ...]
```

### 3. Slot Generation

**getNextAvailableSlots()** - Generate time slots for availability
```typescript
const slots = await TableAvailabilityService.getNextAvailableSlots(
  client,
  tableId,
  '2024-01-20',
  '11:00',  // opens
  '23:00',  // closes
  90,       // 90-minute slots
  15        // buffer
);
// Returns: [{ startTime, endTime, available }, ...]
```

### 4. Input Validation

```typescript
TableAvailabilityService.isValidDateFormat('2024-01-15')  // ✓
TableAvailabilityService.isValidTimeFormat('19:00')       // ✓
TableAvailabilityService.isFutureDate('2024-01-15')       // ✓
```

## Time Range Overlap Logic

Uses standard SQL time-range overlap detection:

```sql
-- Detect overlapping time ranges
WHERE NOT (end_time <= $6 OR start_time >= $7)
```

**Examples:**
- Existing: 19:00-21:00, New: 20:00-22:00 → **Conflict** ✗
- Existing: 19:00-21:00, New: 21:00-23:00 → **No conflict** ✓
- With 15-min buffer: 19:00-21:00 becomes 18:45-21:15 → **Conflict** ✗

## Buffer Time

Adds "quiet period" before/after reservations:

```
Reservation: 19:00 - 21:00
With 15-min buffer:
  - Buffer before: 18:45 - 19:00 (setup)
  - Reservation: 19:00 - 21:00
  - Buffer after: 21:00 - 21:15 (cleanup)

Next booking available: 21:15+
```

**Default:** 15 minutes
**Configurable:** 0-60+ minutes

## Integration Steps

### Step 1: Review the Service ✅
```typescript
// File: src/services/TableAvailabilityService.ts
import { TableAvailabilityService } from './services/TableAvailabilityService';
```

All methods are static, no instantiation needed.

### Step 2: Check Examples ✅
```
File: src/examples/TableAvailabilityServiceExample.ts

- Example 1: Basic availability check
- Example 2: View table schedule
- Example 3: Get available slots
- Example 4: Validation before checking
- Example 5: Compare party sizes
- Example 6: Buffer time impact
```

### Step 3: Read Documentation ✅
- `TABLE_AVAILABILITY_SERVICE.md` - Full API docs
- `TABLE_AVAILABILITY_SUMMARY.md` - Overview & architecture
- `TABLE_AVAILABILITY_QUICK_REF.md` - 5-minute quick start

### Step 4: Create REST Endpoint

```typescript
// src/routes/availability.ts
import { Router } from 'express';
import { AvailabilityController } from '../controllers/AvailabilityController';

const router = Router();

router.post(
  '/:restaurantId/availability',
  validateCheckAvailability(),  // Middleware to validate inputs
  (req, res) => new AvailabilityController().checkAvailability(req, res)
);

export default router;
```

### Step 5: Create Controller

```typescript
// src/controllers/AvailabilityController.ts
import { Request, Response } from 'express';
import { TableAvailabilityService } from '../services/TableAvailabilityService';
import { DatabasePool } from '../database/pool';

export class AvailabilityController {
  private pool: DatabasePool;

  constructor() {
    this.pool = new DatabasePool(/* config */);
  }

  async checkAvailability(req: Request, res: Response): Promise<void> {
    try {
      const { restaurantId } = req.params;
      const { partySize, date, startTime, duration, bufferMinutes } = req.body;

      // Validate
      if (!TableAvailabilityService.isValidDateFormat(date)) {
        res.status(400).json({ error: 'Invalid date format (YYYY-MM-DD)' });
        return;
      }
      if (!TableAvailabilityService.isValidTimeFormat(startTime)) {
        res.status(400).json({ error: 'Invalid time format (HH:MM)' });
        return;
      }
      if (!TableAvailabilityService.isFutureDate(date)) {
        res.status(400).json({ error: 'Date must be in the future' });
        return;
      }

      const client = await this.pool.getClient();
      try {
        const result = await TableAvailabilityService.checkAvailability(
          client,
          restaurantId,
          partySize,
          date,
          startTime,
          duration,
          bufferMinutes ?? 15
        );

        res.json({
          success: true,
          data: result,
        });
      } finally {
        client.release();
      }
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}
```

### Step 6: Create Validation Middleware

```typescript
// src/middleware/validateAvailability.ts
import { body, param, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';
import { TableAvailabilityService } from '../services/TableAvailabilityService';

export function validateCheckAvailability() {
  return [
    param('restaurantId').isUUID().withMessage('Invalid restaurant ID'),
    body('partySize')
      .isInt({ min: 1 })
      .withMessage('Party size must be at least 1'),
    body('date')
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
    body('startTime')
      .custom((value) => {
        if (!TableAvailabilityService.isValidTimeFormat(value)) {
          throw new Error('Invalid time format (use HH:MM)');
        }
        return true;
      }),
    body('duration')
      .isInt({ min: 1 })
      .withMessage('Duration must be at least 1 minute'),
    body('bufferMinutes')
      .optional()
      .isInt({ min: 0, max: 120 })
      .withMessage('Buffer time must be 0-120 minutes'),

    // Error handling middleware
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
```

### Step 7: Mount Routes in App

```typescript
// src/app.ts
import availabilityRoutes from './routes/availability';

app.use('/api/v1/restaurants', availabilityRoutes);
```

### Step 8: Write Tests

```typescript
// src/tests/availability.test.ts
import request from 'supertest';
import app from '../app';

describe('Availability API', () => {
  it('should return available tables for valid request', async () => {
    const response = await (request(app) as any)
      .post('/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/availability')
      .send({
        partySize: 4,
        date: '2024-01-20',
        startTime: '19:00',
        duration: 120,
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data.availableTables)).toBe(true);
  });

  it('should validate date format', async () => {
    const response = await (request(app) as any)
      .post('/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/availability')
      .send({
        partySize: 4,
        date: '20-01-2024', // Invalid format
        startTime: '19:00',
        duration: 120,
      })
      .expect(400);

    expect(response.body.error).toBe('Validation failed');
  });

  it('should not allow past dates', async () => {
    const response = await (request(app) as any)
      .post('/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/availability')
      .send({
        partySize: 4,
        date: '2020-01-20', // Past date
        startTime: '19:00',
        duration: 120,
      })
      .expect(400);

    expect(response.body.error).toBe('Validation failed');
  });
});
```

### Step 9: Create Frontend Integration

```typescript
// Frontend example (React)
const checkAvailability = async (restaurantId, partySize, date, startTime, duration) => {
  const response = await fetch(
    `/api/v1/restaurants/${restaurantId}/availability`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        partySize,
        date,
        startTime,
        duration,
        bufferMinutes: 15,
      }),
    }
  );

  if (!response.ok) {
    throw new Error('Failed to check availability');
  }

  const data = await response.json();
  return data.data.availableTables; // Returns list of available tables
};

// Usage
const tables = await checkAvailability(
  restaurantId,
  4,           // 4 people
  '2024-01-20',
  '19:00',
  120          // 2 hours
);

tables.forEach(table => {
  console.log(`Table ${table.table_number}: ${table.capacity} seats`);
});
```

## API Endpoint Specification

```
POST /api/v1/restaurants/:restaurantId/availability

Request Body:
{
  "partySize": 4,           // number (required, > 0)
  "date": "2024-01-20",     // string (required, YYYY-MM-DD)
  "startTime": "19:00",     // string (required, HH:MM)
  "duration": 120,          // number (required, > 0, minutes)
  "bufferMinutes": 15       // number (optional, default: 15, 0-120)
}

Response (200 OK):
{
  "success": true,
  "data": {
    "restaurantId": "550e8400-e29b-41d4-a716-446655440000",
    "requestedDate": "2024-01-20",
    "requestedStartTime": "19:00",
    "requestedEndTime": "21:00",
    "requestedPartySize": 4,
    "bufferMinutes": 15,
    "availableTables": [
      {
        "id": "660e8400-e29b-41d4-a716-446655440000",
        "restaurant_id": "550e8400-e29b-41d4-a716-446655440000",
        "table_number": 1,
        "capacity": 4,
        "location": "Window",
        "is_available": true,
        "remainingCapacity": 0,
        "availableFrom": "19:00",
        "availableUntil": "21:00"
      },
      {
        "id": "770e8400-e29b-41d4-a716-446655440000",
        "restaurant_id": "550e8400-e29b-41d4-a716-446655440000",
        "table_number": 3,
        "capacity": 6,
        "location": "Center",
        "is_available": true,
        "remainingCapacity": 2,
        "availableFrom": "19:00",
        "availableUntil": "21:00"
      }
    ],
    "totalTablesChecked": 10
  }
}

Response (400 Bad Request):
{
  "error": "Validation failed",
  "details": [
    {
      "type": "field",
      "msg": "Date must be in the future",
      "path": "date"
    }
  ]
}
```

## Optimization Tips

### Database Indexes
```sql
CREATE INDEX idx_reservations_table_date_status 
  ON reservations(table_id, reservation_date, status);
```

### Caching
```typescript
// Cache table lists (invalidate on changes)
const cachedTables = new Map<string, ITable[]>();
```

### Batch Checks
```typescript
// Check multiple time slots efficiently
const times = ['19:00', '20:00', '21:00'];
const results = await Promise.all(
  times.map(time => checkAvailability(client, restaurantId, ...))
);
```

## Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| No tables found | All tables booked | Suggest different time or larger party tolerance |
| Invalid date format | Wrong format | Use YYYY-MM-DD (e.g., 2024-01-20) |
| Invalid time format | Wrong format | Use HH:MM (e.g., 19:00) |
| Date in the past | Old date provided | Only allow future dates |
| Party size 0 | Invalid input | Validate partySize > 0 |
| Slow queries | Large restaurant | Add indexes, implement caching |

## Summary

The **TableAvailabilityService** provides:

✅ Production-ready availability checking
✅ SQL time-range overlap detection
✅ Configurable buffer time
✅ Comprehensive validation
✅ Detailed API documentation
✅ Working examples
✅ Clear integration path

**Ready to integrate?** Follow the 9 steps above to add availability endpoints to your API.

**Questions?** Check `TABLE_AVAILABILITY_QUICK_REF.md` for quick answers.
