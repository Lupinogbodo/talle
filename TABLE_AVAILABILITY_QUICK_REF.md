# Table Availability Service - Quick Reference

## Installation & Imports

```typescript
import { TableAvailabilityService } from './services/TableAvailabilityService';
import { PoolClient } from 'pg';
```

## Basic Usage (5 minutes)

### 1. Check What Tables Are Available

```typescript
const client = await pool.getClient();
try {
  const available = await TableAvailabilityService.checkAvailability(
    client,
    '550e8400-e29b-41d4-a716-446655440000', // restaurantId
    4,                                       // party size (guests)
    '2024-01-20',                           // date (YYYY-MM-DD)
    '19:00',                                // start time (HH:MM)
    120,                                    // duration (minutes)
    15                                      // buffer time (minutes, optional)
  );
  
  console.log(`Found ${available.availableTables.length} tables`);
  
  available.availableTables.forEach(table => {
    console.log(`Table ${table.table_number}: ${table.capacity} seats`);
  });
} finally {
  client.release();
}
```

## Common Patterns

### Pattern 1: API Endpoint Handler
```typescript
async checkAvailability(req: Request, res: Response): Promise<void> {
  try {
    const { restaurantId, partySize, date, startTime, duration } = req.body;
    
    // Validate
    if (!TableAvailabilityService.isValidDateFormat(date)) {
      res.status(400).json({ error: 'Invalid date format' });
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
        15
      );
      
      res.json({ success: true, data: result });
    } finally {
      client.release();
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
}
```

### Pattern 2: Validate Before Checking
```typescript
// Always validate first!
if (!TableAvailabilityService.isValidDateFormat(date)) {
  throw new Error('Invalid date');
}

if (!TableAvailabilityService.isValidTimeFormat(startTime)) {
  throw new Error('Invalid time');
}

if (!TableAvailabilityService.isFutureDate(date)) {
  throw new Error('Date must be in future');
}

if (partySize <= 0) {
  throw new Error('Party size must be > 0');
}

// Now safe to check availability
const result = await TableAvailabilityService.checkAvailability(
  client,
  restaurantId,
  partySize,
  date,
  startTime,
  duration
);
```

### Pattern 3: Get Table Schedule
```typescript
// See what times a specific table is booked
const schedule = await TableAvailabilityService.getTableAvailabilitySchedule(
  client,
  tableId,
  '2024-01-20'
);

// Shows: [
//   { timeSlot: "19:00-21:00", startTime: "19:00", endTime: "21:00", isAvailable: false },
//   { timeSlot: "21:30-23:00", startTime: "21:30", endTime: "23:00", isAvailable: false },
// ]
```

### Pattern 4: Generate Available Slots
```typescript
// Get available time slots for booking
const slots = await TableAvailabilityService.getNextAvailableSlots(
  client,
  tableId,
  '2024-01-20',
  '11:00',    // restaurant opens
  '23:00',    // restaurant closes
  90,         // 90-minute slots
  15          // 15-minute buffer between bookings
);

// Shows: [
//   { startTime: "11:00", endTime: "12:30", available: true },
//   { startTime: "12:45", endTime: "14:15", available: false },
//   ...
// ]
```

## API Reference

### checkAvailability()

**What it does:** Finds all tables that can accommodate a party at a specific time.

**Parameters:**
```typescript
(
  client,              // Database connection
  restaurantId,        // Restaurant UUID
  partySize,           // Number of guests (1+)
  date,                // "YYYY-MM-DD" format
  startTime,           // "HH:MM" format
  duration,            // Minutes (1+)
  bufferMinutes = 15   // Minutes between bookings (optional)
) => Promise<ITableAvailabilityResult>
```

**Returns:**
```typescript
{
  restaurantId,
  requestedDate,
  requestedStartTime,
  requestedEndTime,     // Calculated from startTime + duration
  requestedPartySize,
  bufferMinutes,
  availableTables: [    // Only tables that work!
    {
      id, restaurant_id, table_number, capacity, location,
      is_available, created_at, updated_at,
      remainingCapacity,  // capacity - partySize
      availableFrom,      // startTime
      availableUntil      // endTime
    }
  ],
  totalTablesChecked
}
```

### getTableAvailabilitySchedule()

**What it does:** Shows all booked times for one table.

```typescript
(client, tableId, date) => Promise<Array<{
  timeSlot,      // "HH:MM-HH:MM"
  startTime,     // "HH:MM"
  endTime,       // "HH:MM"
  isAvailable    // boolean
}>>
```

### getNextAvailableSlots()

**What it does:** Creates time slot grid showing availability.

```typescript
(
  client,
  tableId,
  date,
  restaurantOpeningTime,  // "HH:MM"
  restaurantClosingTime,  // "HH:MM"
  slotDuration = 60,      // Minutes
  bufferMinutes = 15      // Minutes
) => Promise<Array<{
  startTime,     // "HH:MM"
  endTime,       // "HH:MM"
  available      // boolean
}>>
```

## Validation Methods

```typescript
// Validate date format (YYYY-MM-DD)
TableAvailabilityService.isValidDateFormat('2024-01-15')  // true
TableAvailabilityService.isValidDateFormat('2024/01/15')  // false

// Validate time format (HH:MM or HH:MM:SS)
TableAvailabilityService.isValidTimeFormat('19:00')       // true
TableAvailabilityService.isValidTimeFormat('25:00')       // false

// Check if date is in future
TableAvailabilityService.isFutureDate('2024-01-15')       // true/false
TableAvailabilityService.isFutureDate('2020-01-15')       // false
```

## Buffer Time Examples

**No buffer (0 minutes):**
```
Table booked 19:00-21:00
Next booking: Can start at 21:00
```

**15-minute buffer (default):**
```
Table booked 19:00-21:00
Buffer period: 21:00-21:15 (cleaning, setup)
Next booking: Can start at 21:15
```

**30-minute buffer:**
```
Table booked 19:00-21:00
Buffer period: 21:00-21:30
Next booking: Can start at 21:30
```

## Real-World Scenarios

### Scenario 1: Restaurant Website Booking Form
```typescript
// User selects: 4 people, Jan 20, 7 PM, 2 hours

const available = await TableAvailabilityService.checkAvailability(
  client,
  restaurantId,
  4,           // 4 people
  '2024-01-20', // Jan 20
  '19:00',     // 7 PM
  120,         // 2 hours
  15           // 15-min buffer
);

// Show user which tables they can book
showAvailableTablesUI(available.availableTables);
```

### Scenario 2: Restaurant Admin Panel
```typescript
// Admin checking schedule for specific table

const schedule = await TableAvailabilityService.getTableAvailabilitySchedule(
  client,
  tableId,
  '2024-01-20'
);

// Display calendar-like view
renderTableSchedule(schedule);
```

### Scenario 3: Customer Service Agent
```typescript
// Agent trying to fit walk-in customers

const slots = await TableAvailabilityService.getNextAvailableSlots(
  client,
  preferredTableId,
  '2024-01-20',
  '11:00',    // restaurant hours
  '23:00',
  120,        // 2-hour slots
  15          // standard buffer
);

// Show agent available times
const availableTimes = slots.filter(s => s.available);
```

## Error Handling

```typescript
try {
  // Validate inputs first
  if (partySize <= 0) throw new Error('Party size must be positive');
  if (!TableAvailabilityService.isValidDateFormat(date)) {
    throw new Error('Invalid date format (use YYYY-MM-DD)');
  }
  if (!TableAvailabilityService.isValidTimeFormat(startTime)) {
    throw new Error('Invalid time format (use HH:MM)');
  }
  if (!TableAvailabilityService.isFutureDate(date)) {
    throw new Error('Cannot book in the past');
  }
  if (duration <= 0) throw new Error('Duration must be positive');
  
  // Then check availability
  const result = await TableAvailabilityService.checkAvailability(
    client,
    restaurantId,
    partySize,
    date,
    startTime,
    duration
  );
  
  if (result.availableTables.length === 0) {
    console.log('Sorry, no tables available at that time');
    return;
  }
  
  console.log(`Great! ${result.availableTables.length} tables available`);
  
} catch (error) {
  console.error('Error checking availability:', error.message);
  // Show user-friendly error message
}
```

## Performance Tips

### Tip 1: Cache Table Lists
```typescript
// Don't fetch tables on every request
const cachedTables = new Map<string, ITable[]>();

// Get from cache
let tables = cachedTables.get(restaurantId);
if (!tables) {
  tables = await TableAvailabilityService.getRestaurantTables(client, restaurantId);
  cachedTables.set(restaurantId, tables);
}

// Use cached tables
for (const timeSlot of availableSlots) {
  // ... check availability
}

// Invalidate cache when tables change
cachedTables.delete(restaurantId);
```

### Tip 2: Batch Multiple Checks
```typescript
// Instead of:
// - Check availability for 19:00
// - Check availability for 20:00
// - Check availability for 21:00

// Do this more efficiently:
const times = ['19:00', '20:00', '21:00'];
const results = await Promise.all(
  times.map(time =>
    TableAvailabilityService.checkAvailability(
      client,
      restaurantId,
      partySize,
      date,
      time,
      duration
    )
  )
);
```

## Testing

```typescript
// Test basic availability
const result = await TableAvailabilityService.checkAvailability(
  client,
  restaurantId,
  4,
  '2024-01-20',
  '19:00',
  120
);

expect(result.availableTables.length).toBeGreaterThan(0);
expect(result.totalTablesChecked).toBeGreaterThan(0);

// Test validation
expect(TableAvailabilityService.isValidDateFormat('2024-01-20')).toBe(true);
expect(TableAvailabilityService.isValidTimeFormat('19:00')).toBe(true);
expect(TableAvailabilityService.isFutureDate('2024-01-20')).toBe(true);
```

## Troubleshooting

| Problem | Solution |
|---------|----------|
| No tables found even though some exist | Check: capacity >= partySize? Check reservations blocking? Check buffer time settings? |
| Invalid date error | Use format YYYY-MM-DD (e.g., 2024-01-20, not 20-01-2024) |
| Invalid time error | Use format HH:MM (e.g., 19:00, not 7:00 PM) |
| Can't book at restaurant closing time | Reservations must fit before closing (19:00-21:00 won't work if closes at 21:00) |
| Slow queries | Check: Do you have database indexes? Large restaurant (50+ tables)? Consider caching |

## Docs & Examples

- 📖 **Full Documentation:** See `TABLE_AVAILABILITY_SERVICE.md`
- 📋 **Working Examples:** See `src/examples/TableAvailabilityServiceExample.ts`
- 📊 **Summary:** See `TABLE_AVAILABILITY_SUMMARY.md`
- 🔍 **Source Code:** `src/services/TableAvailabilityService.ts`
