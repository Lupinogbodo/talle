# Table Availability Service Documentation

## Overview

The `TableAvailabilityService` is a comprehensive service class for checking table availability at restaurants. It considers multiple factors including table capacity, existing reservations, and optional buffer times between bookings.

## Key Features

- ✅ **Capacity Matching**: Finds tables that can accommodate the requested party size
- ✅ **Conflict Detection**: Checks for overlapping reservations using SQL time-range logic
- ✅ **Buffer Time Support**: Adds configurable buffer time between consecutive bookings
- ✅ **Schedule Viewing**: Get detailed availability schedules for specific tables
- ✅ **Slot Generation**: Generate available time slots based on restaurant hours
- ✅ **Validation Utilities**: Built-in date/time format and logic validation
- ✅ **Status-Aware**: Considers reservations in pending, confirmed, and checked-in states

## Main Methods

### checkAvailability()

Checks which tables are available for a given time slot and party size.

**Signature:**
```typescript
static async checkAvailability(
  client: PoolClient,
  restaurantId: string,
  partySize: number,
  date: string,                    // YYYY-MM-DD format
  startTime: string,               // HH:MM format
  duration: number,                // minutes
  bufferMinutes?: number           // default: 15
): Promise<ITableAvailabilityResult>
```

**Parameters:**
- `client`: Database connection client
- `restaurantId`: UUID of the restaurant
- `partySize`: Number of guests (must be > 0)
- `date`: Reservation date in YYYY-MM-DD format
- `startTime`: Start time in HH:MM format
- `duration`: Reservation duration in minutes (must be > 0)
- `bufferMinutes`: Buffer time before/after reservation (default: 15 minutes)

**Returns:**
```typescript
{
  restaurantId: string;
  requestedDate: string;
  requestedStartTime: string;
  requestedEndTime: string;
  requestedPartySize: number;
  bufferMinutes: number;
  availableTables: IAvailableTableDetail[];
  totalTablesChecked: number;
}
```

**Example:**
```typescript
const result = await TableAvailabilityService.checkAvailability(
  client,
  restaurantId,
  4,           // party of 4
  '2024-01-15',
  '19:00',
  120,         // 2-hour reservation
  15           // 15-minute buffer
);

console.log(`${result.availableTables.length} tables available`);
result.availableTables.forEach(table => {
  console.log(`Table ${table.table_number}: capacity ${table.capacity}`);
});
```

---

### getTableAvailabilitySchedule()

Get a detailed schedule of all reservations for a specific table on a given date.

**Signature:**
```typescript
static async getTableAvailabilitySchedule(
  client: PoolClient,
  tableId: string,
  date: string
): Promise<Array<{
  timeSlot: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}>>
```

**Example:**
```typescript
const schedule = await TableAvailabilityService.getTableAvailabilitySchedule(
  client,
  tableId,
  '2024-01-15'
);

schedule.forEach(slot => {
  console.log(`${slot.startTime}-${slot.endTime}: ${slot.isAvailable ? 'FREE' : 'BOOKED'}`);
});
```

---

### getNextAvailableSlots()

Generate a list of available time slots for a table on a specific date.

**Signature:**
```typescript
static async getNextAvailableSlots(
  client: PoolClient,
  tableId: string,
  date: string,
  restaurantOpeningTime: string,
  restaurantClosingTime: string,
  slotDuration?: number,           // default: 60 minutes
  bufferMinutes?: number           // default: 15 minutes
): Promise<Array<{
  startTime: string;
  endTime: string;
  available: boolean;
}>>
```

**Example:**
```typescript
const slots = await TableAvailabilityService.getNextAvailableSlots(
  client,
  tableId,
  '2024-01-15',
  '11:00',  // opens at 11 AM
  '23:00',  // closes at 11 PM
  90,       // 90-minute slots
  15        // 15-minute buffer
);

slots.filter(s => s.available).forEach(slot => {
  console.log(`Available: ${slot.startTime}-${slot.endTime}`);
});
```

---

### Validation Utilities

#### isValidTimeFormat()
Validates time string format (HH:MM or HH:MM:SS).

```typescript
if (!TableAvailabilityService.isValidTimeFormat('19:00')) {
  // Handle invalid format
}
```

#### isValidDateFormat()
Validates date string format (YYYY-MM-DD) and checks if date is valid.

```typescript
if (!TableAvailabilityService.isValidDateFormat('2024-01-15')) {
  // Handle invalid format
}
```

#### isFutureDate()
Checks if a date is in the future (not past or today).

```typescript
if (!TableAvailabilityService.isFutureDate('2024-01-15')) {
  // Date is in the past
}
```

---

## Time Range Overlap Logic

The service uses SQL standard time-range overlap detection:

```sql
-- Two time ranges overlap if:
-- NOT (end1 <= start2 OR end2 <= start1)
-- Which means: (start1 < end2 AND start2 < end1)

WHERE NOT (end_time <= $6 OR start_time >= $7)
```

**Example:**
- Existing reservation: 19:00 - 21:00
- New reservation attempt: 20:00 - 22:00
- **Result:** Conflict detected (overlap from 20:00-21:00)

**With 15-minute buffer:**
- Reservation slots: 18:45 - 21:15 (including buffer)
- New reservation: 20:00 - 22:00
- **Result:** Still conflicts

---

## Buffer Time Explanation

The buffer time adds a "quiet period" before and after reservations to allow cleaning, table setup, guest transitions, etc.

**Example with 15-minute buffer:**
```
Restaurant opens: 11:00
Table booked: 12:00 - 14:00

Actual occupied time:
11:59:59 ← Buffer starts (15 min before)
12:00:00 ← Guest arrives
...
14:00:00 ← Guest leaves
14:14:59 ← Buffer ends (15 min after)
14:15:00 ← Available for next booking
```

**Configuration:**
- Minimum buffer: 0 minutes (back-to-back bookings)
- Default buffer: 15 minutes
- Typical range: 15-30 minutes

---

## Real-World Usage Example

### Complete Availability Check with Frontend Integration

```typescript
// Controller method
async checkTableAvailability(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { restaurantId, partySize, date, startTime, duration } = req.body;

    // Validate inputs
    if (!TableAvailabilityService.isValidDateFormat(date)) {
      res.status(400).json({ error: 'Invalid date format' });
      return;
    }

    if (!TableAvailabilityService.isFutureDate(date)) {
      res.status(400).json({ error: 'Date must be in the future' });
      return;
    }

    if (!TableAvailabilityService.isValidTimeFormat(startTime)) {
      res.status(400).json({ error: 'Invalid time format' });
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
        15  // 15-minute buffer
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
```

---

## Database Considerations

### Required Indexes (for performance)

```sql
-- Check if these exist for optimal query performance
CREATE INDEX IF NOT EXISTS idx_reservations_table_date 
  ON reservations(table_id, reservation_date);

CREATE INDEX IF NOT EXISTS idx_reservations_status 
  ON reservations(status);

CREATE INDEX IF NOT EXISTS idx_reservations_time_range 
  ON reservations(table_id, start_time, end_time);
```

### Reservation Status Filtering

The service considers these statuses as "blocking":
- `PENDING` - Awaiting confirmation
- `CONFIRMED` - Confirmed booking
- `CHECKED_IN` - Guest has arrived

Excluded statuses (don't block availability):
- `COMPLETED` - Finished reservation
- `CANCELLED` - Cancelled by guest/restaurant
- `NO_SHOW` - Guest didn't arrive

---

## Performance Notes

### Query Optimization
- One query to fetch restaurant tables
- One query per table to check conflicts
- For N tables: ~(N+1) database queries total

**Recommended limits:**
- Small restaurants (1-20 tables): No optimization needed
- Medium restaurants (20-50 tables): Consider caching table list
- Large restaurants (50+ tables): Implement batch conflict checks

### Caching Strategy
```typescript
// Cache restaurant tables (invalidate on changes)
const cachedTables = await TableAvailabilityService.getRestaurantTables(
  client,
  restaurantId
);

// Use cached tables for multiple availability checks
for (const timeSlot of timeSlots) {
  // Use existing table list without re-fetching
}
```

---

## Time Calculations

The service handles time math with support for:
- HH:MM and HH:MM:SS formats
- Crossing midnight boundaries
- 24-hour time format

**Example:**
```
Start: 23:00, Duration: 120 minutes
End: 01:00 (next day - stored as 25:00 internally, wrapped to 01:00)
```

---

## Error Handling

```typescript
try {
  const result = await TableAvailabilityService.checkAvailability(
    client,
    restaurantId,
    0,    // Invalid: must be > 0
    '2024-01-15',
    '19:00',
    120
  );
} catch (error) {
  // Error: Party size must be greater than 0
}
```

---

## Integration Checklist

- [ ] Import `TableAvailabilityService` in your controller
- [ ] Create REST endpoint for availability checks (e.g., GET /api/v1/restaurants/{id}/availability)
- [ ] Add validation middleware for date/time formats
- [ ] Add validation middleware for party size (1-X where X is max restaurant capacity)
- [ ] Handle timezone considerations if needed
- [ ] Add caching layer for high-traffic endpoints
- [ ] Write tests for boundary cases (midnight transitions, etc.)
- [ ] Create user-facing API documentation
- [ ] Add UI for selecting available tables

---

## Testing Examples

```typescript
describe('TableAvailabilityService', () => {
  it('should find available tables for valid reservation', async () => {
    const result = await TableAvailabilityService.checkAvailability(
      client,
      restaurantId,
      4,
      '2024-01-20',  // Future date
      '19:00',
      120
    );

    expect(result.availableTables.length).toBeGreaterThan(0);
  });

  it('should exclude tables with insufficient capacity', async () => {
    const result = await TableAvailabilityService.checkAvailability(
      client,
      restaurantId,
      10,  // Party of 10
      '2024-01-20',
      '19:00',
      120
    );

    // All returned tables should have capacity >= 10
    result.availableTables.forEach(table => {
      expect(table.capacity).toBeGreaterThanOrEqual(10);
    });
  });

  it('should detect reservation conflicts', async () => {
    // Create a reservation: 19:00 - 21:00
    // Check availability: 20:00 - 22:00
    // Should NOT return that table

    const result = await TableAvailabilityService.checkAvailability(
      client,
      restaurantId,
      2,
      '2024-01-20',
      '20:00',  // Overlaps with existing
      120
    );

    const bookedTable = result.availableTables.find(
      t => t.id === conflictingTableId
    );
    expect(bookedTable).toBeUndefined();
  });

  it('should respect buffer time', async () => {
    // Reservation: 19:00 - 21:00 (with 15-min buffer: 18:45 - 21:15)
    // Attempt: 21:00 - 23:00 (within buffer zone)
    // Should fail with buffer, pass without

    const withBuffer = await TableAvailabilityService.checkAvailability(
      client,
      restaurantId,
      2,
      '2024-01-20',
      '21:00',
      120,
      15  // Buffer enabled
    );

    const noBuffer = await TableAvailabilityService.checkAvailability(
      client,
      restaurantId,
      2,
      '2024-01-20',
      '21:00',
      120,
      0   // No buffer
    );

    expect(withBuffer.availableTables.length).toBeLessThanOrEqual(
      noBuffer.availableTables.length
    );
  });
});
```

---

## Related Services

- **ReservationService**: For creating and managing reservations
- **RestaurantController**: For restaurant-related HTTP endpoints
- **DatabaseQueryService**: Low-level database query methods
- **DatabasePool**: Database connection pool management

---

## Future Enhancements

- [ ] Multi-table reservations (seats spread across multiple tables)
- [ ] Special event handling (closed dates, limited capacity)
- [ ] Pre-ordering with kitchen prep time
- [ ] VIP/priority table assignments
- [ ] Waitlist functionality
- [ ] Dynamic pricing based on time slots
- [ ] Integration with external booking platforms
