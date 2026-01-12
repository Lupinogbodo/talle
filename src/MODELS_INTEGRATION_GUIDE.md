# Database Models and Integration Guide

## Overview

This guide covers the TypeScript models and database integration for the restaurant reservation API. The models provide type safety, validation, and business logic for handling restaurants, tables, and reservations.

## Table of Contents

1. [Models](#models)
2. [Configuration](#configuration)
3. [Database Connection](#database-connection)
4. [Query Service](#query-service)
5. [Usage Examples](#usage-examples)
6. [Best Practices](#best-practices)

---

## Models

### Restaurant Model

Represents a restaurant entity in the system.

**Interfaces:**
- `IRestaurant` - Database record
- `IRestaurantInput` - DTO for create/update operations
- `IRestaurantWithTables` - Restaurant with related tables

**Properties:**
```typescript
id: string;                 // UUID
name: string;              // Restaurant name
address?: string;          // Street address
city?: string;             // City name
phone?: string;            // Contact phone
email?: string;            // Contact email
opening_time: string;      // HH:MM:SS format
closing_time: string;      // HH:MM:SS format
total_tables: number;      // Total number of tables
capacity: number;          // Total seating capacity
created_at: Date;
updated_at: Date;
```

**Methods:**
```typescript
isOpenNow(): boolean;      // Check if currently open
validate(): ValidationResult; // Validate data
```

**Example Usage:**
```typescript
import { Restaurant } from './src/models';

const restaurantData = {
  id: 'uuid-1',
  name: 'The Golden Fork',
  address: '123 Main St',
  city: 'New York',
  opening_time: '11:00:00',
  closing_time: '23:00:00',
  total_tables: 12,
  capacity: 80,
  created_at: new Date(),
  updated_at: new Date(),
};

const restaurant = new Restaurant(restaurantData);
const validation = restaurant.validate();

if (validation.isValid) {
  console.log('Restaurant is valid');
} else {
  console.log('Errors:', validation.errors);
}

// Check if open
if (restaurant.isOpenNow()) {
  console.log('Restaurant is open');
}
```

### Table Model

Represents a restaurant table.

**Interfaces:**
- `ITable` - Database record
- `ITableInput` - DTO for create/update
- `ITableWithRestaurant` - Table with restaurant relationship

**Properties:**
```typescript
id: string;                 // UUID
restaurant_id: string;     // Foreign key
table_number: number;      // Table number within restaurant
capacity: number;          // Seating capacity
location?: string;         // Table location (window, patio, etc.)
is_available: boolean;     // Availability status
created_at: Date;
updated_at: Date;
```

**Methods:**
```typescript
canAccommodate(partySize: number): boolean;  // Check if table fits party
setAvailable(available: boolean): void;      // Update availability
getRemainingCapacity(partySize: number): number;  // Get extra seats
validate(): ValidationResult; // Validate data
```

**Example Usage:**
```typescript
import { Table } from './src/models';

const table = new Table({
  id: 'uuid-2',
  restaurant_id: 'uuid-1',
  table_number: 1,
  capacity: 4,
  location: 'Window',
  is_available: true,
  created_at: new Date(),
  updated_at: new Date(),
});

// Check if can accommodate party of 4
if (table.canAccommodate(4)) {
  console.log('Table can accommodate 4 people');
}

// Get extra seats
const extra = table.getRemainingCapacity(4);
console.log('Extra capacity:', extra); // 0
```

### Reservation Model

Represents a customer reservation.

**Interfaces:**
- `IReservation` - Database record
- `IReservationInput` - DTO for create/update
- `IReservationWithRelationships` - Reservation with related entities

**Properties:**
```typescript
id: string;                  // UUID
restaurant_id: string;       // Foreign key
table_id?: string;           // Foreign key (optional)
customer_name: string;       // Guest name
customer_email?: string;     // Guest email
phone: string;               // Guest phone
party_size: number;          // Number of guests
reservation_date: string;    // YYYY-MM-DD format
start_time: string;          // HH:MM:SS format
end_time: string;            // HH:MM:SS format
duration_minutes?: number;   // Auto-calculated or provided
special_requests?: string;   // Special requests or notes
status: ReservationStatus;   // pending | confirmed | checked_in | completed | cancelled | no_show
created_at: Date;
updated_at: Date;
```

**Enum - ReservationStatus:**
```typescript
PENDING = 'pending'           // Created but not confirmed
CONFIRMED = 'confirmed'       // Confirmed by restaurant
CHECKED_IN = 'checked_in'     // Customer checked in
COMPLETED = 'completed'       // Reservation completed
CANCELLED = 'cancelled'       // Cancelled by customer/restaurant
NO_SHOW = 'no_show'          // Customer didn't show up
```

**Methods:**
```typescript
calculateDuration(): number;                    // Get duration in minutes
isUpcoming(): boolean;                          // Check if future reservation
isInProgress(): boolean;                        // Check if currently happening
hasPassed(): boolean;                           // Check if past reservation
canBeCancelled(): boolean;                      // Check if can be cancelled
canBeCheckedIn(): boolean;                      // Check if can be checked in
conflictsWith(other: IReservation): boolean;   // Check time conflict
validate(): ValidationResult;                   // Validate data
```

**Example Usage:**
```typescript
import { Reservation, ReservationStatus } from './src/models';

const reservation = new Reservation({
  id: 'uuid-3',
  restaurant_id: 'uuid-1',
  table_id: 'uuid-2',
  customer_name: 'John Doe',
  customer_email: 'john@example.com',
  phone: '+1-555-0100',
  party_size: 4,
  reservation_date: '2026-01-20',
  start_time: '19:00:00',
  end_time: '20:30:00',
  status: ReservationStatus.CONFIRMED,
  created_at: new Date(),
  updated_at: new Date(),
});

// Check various states
if (reservation.isUpcoming()) {
  console.log('Upcoming reservation');
}

if (reservation.canBeCheckedIn()) {
  console.log('Ready to check in');
}

// Calculate duration
const duration = reservation.calculateDuration(); // 90 minutes

// Check for conflicts
const otherReservation = new Reservation({
  // ... similar data
  start_time: '19:30:00',
  end_time: '21:00:00',
});

if (reservation.conflictsWith(otherReservation)) {
  console.log('Time conflict detected');
}
```

---

## Configuration

### Environment Variables

Create a `.env` file with database credentials:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=restaurant_db
DB_USER=postgres
DB_PASSWORD=your_password

# Connection Pool
DB_POOL_MAX=20
DB_IDLE_TIMEOUT=30000
DB_CONNECTION_TIMEOUT=2000

# API Configuration
API_PREFIX=/api/v1
JWT_SECRET=your_secret_key
JWT_EXPIRATION=24h
```

### Load Configuration

```typescript
import { loadConfig, getConfig } from './src/config/env';

// Load configuration (validates required variables)
const config = loadConfig();

// Or use singleton
const config = getConfig();

console.log('Database:', config.database.name);
console.log('API Prefix:', config.api.prefix);
```

---

## Database Connection

### Initialize Connection Pool

```typescript
import { createDatabasePool } from './src/database/pool';

// Create pool (connects to database)
const pool = createDatabasePool();
await pool.connect();

// Get a client for a query
const client = await pool.getClient();
try {
  const result = await client.query('SELECT * FROM restaurants');
  console.log(result.rows);
} finally {
  client.release();
}

// Close pool on shutdown
await pool.close();
```

### Use Transactions

```typescript
await pool.transaction(async (client) => {
  // All queries in this callback are in a transaction
  // Automatically rolls back on error
  await client.query('INSERT INTO restaurants ...');
  await client.query('INSERT INTO tables ...');
  // Commits on success
});
```

### Pool Statistics

```typescript
const stats = pool.getPoolStats();
console.log('Total connections:', stats.totalConnections);
console.log('Available:', stats.availableConnections);
console.log('Waiting:', stats.waitingConnections);
```

---

## Query Service

### DatabaseQueryService

Provides type-safe query methods for common operations.

**Restaurants:**
```typescript
// Get all restaurants
const restaurants = await DatabaseQueryService.getRestaurants(client);

// Get by ID
const restaurant = await DatabaseQueryService.getRestaurantById(client, id);

// Create
const newRestaurant = await DatabaseQueryService.createRestaurant(client, {
  name: 'Restaurant Name',
  opening_time: '11:00:00',
  closing_time: '23:00:00',
  total_tables: 10,
  capacity: 60,
});
```

**Tables:**
```typescript
// Get tables for restaurant
const tables = await DatabaseQueryService.getTablesByRestaurant(client, restaurantId);

// Get available tables
const available = await DatabaseQueryService.getAvailableTables(
  client,
  restaurantId,
  minCapacity // optional
);

// Create table
const newTable = await DatabaseQueryService.createTable(client, {
  restaurant_id: restaurantId,
  table_number: 5,
  capacity: 4,
  location: 'Window',
});
```

**Reservations:**
```typescript
// Get reservations for specific date
const reservations = await DatabaseQueryService.getReservationsByDate(
  client,
  restaurantId,
  '2026-01-20'
);

// Get upcoming reservations
const upcoming = await DatabaseQueryService.getUpcomingReservations(
  client,
  restaurantId,
  30 // days ahead
);

// Check conflicts
const conflicts = await DatabaseQueryService.getConflictingReservations(
  client,
  tableId,
  '2026-01-20',
  '19:00:00',
  '20:30:00'
);

// Create reservation
const reservation = await DatabaseQueryService.createReservation(client, {
  restaurant_id: restaurantId,
  table_id: tableId,
  customer_name: 'John Doe',
  phone: '+1-555-0100',
  party_size: 4,
  reservation_date: '2026-01-20',
  start_time: '19:00:00',
  end_time: '20:30:00',
});

// Update status
await DatabaseQueryService.updateReservationStatus(
  client,
  reservationId,
  ReservationStatus.CONFIRMED
);

// Assign table
await DatabaseQueryService.assignTableToReservation(client, reservationId, tableId);

// Get by ID
const res = await DatabaseQueryService.getReservationById(client, reservationId);

// Find by phone
const customerReservations = await DatabaseQueryService.findReservationsByPhone(
  client,
  '+1-555-0100'
);

// Get statistics
const stats = await DatabaseQueryService.getRestaurantStats(client, restaurantId);
```

---

## Usage Examples

### Example 1: Create and Validate Restaurant

```typescript
import { Restaurant } from './src/models';
import { DatabaseQueryService } from './src/database/queryService';
import { createDatabasePool } from './src/database/pool';

async function createRestaurant() {
  const pool = createDatabasePool();
  const client = await pool.getClient();
  
  try {
    // Validate input
    const input = {
      name: 'The Golden Fork',
      opening_time: '11:00:00',
      closing_time: '23:00:00',
      total_tables: 12,
      capacity: 80,
    };

    const tempRestaurant = new Restaurant({
      id: '',
      created_at: new Date(),
      updated_at: new Date(),
      ...input,
    });

    const validation = tempRestaurant.validate();
    if (!validation.isValid) {
      throw new Error(validation.errors.join(', '));
    }

    // Create in database
    const restaurant = await DatabaseQueryService.createRestaurant(client, input);
    return restaurant;
  } finally {
    client.release();
  }
}
```

### Example 2: Make a Reservation with Validation

```typescript
async function makeReservation(
  restaurantId: string,
  partySize: number,
  date: string,
  startTime: string,
  endTime: string
) {
  const pool = createDatabasePool();

  return await pool.transaction(async (client) => {
    // 1. Validate input
    const reservationInput = {
      restaurant_id: restaurantId,
      customer_name: 'John Doe',
      phone: '+1-555-0100',
      party_size: partySize,
      reservation_date: date,
      start_time: startTime,
      end_time: endTime,
    };

    const tempReservation = new Reservation({
      id: '',
      status: ReservationStatus.PENDING,
      created_at: new Date(),
      updated_at: new Date(),
      ...reservationInput,
    });

    const validation = tempReservation.validate();
    if (!validation.isValid) {
      throw new Error(validation.errors.join(', '));
    }

    // 2. Find available tables
    const availableTables = await DatabaseQueryService.getAvailableTables(
      client,
      restaurantId,
      partySize
    );

    if (availableTables.length === 0) {
      throw new Error('No available tables');
    }

    const selectedTable = availableTables[0];

    // 3. Check for conflicts
    const conflicts = await DatabaseQueryService.getConflictingReservations(
      client,
      selectedTable.id,
      date,
      startTime,
      endTime
    );

    if (conflicts.length > 0) {
      throw new Error('Table is already reserved at this time');
    }

    // 4. Create reservation
    const reservation = await DatabaseQueryService.createReservation(client, {
      ...reservationInput,
      table_id: selectedTable.id,
    });

    // 5. Confirm reservation
    const confirmed = await DatabaseQueryService.updateReservationStatus(
      client,
      reservation.id,
      ReservationStatus.CONFIRMED
    );

    return confirmed;
  });
}
```

### Example 3: Find Customer Reservations

```typescript
async function findCustomerReservations(phone: string) {
  const pool = createDatabasePool();
  const client = await pool.getClient();

  try {
    const reservations = await DatabaseQueryService.findReservationsByPhone(
      client,
      phone
    );

    // Convert to model instances for validation/methods
    const reservationModels = reservations.map(
      (r) => new Reservation(r)
    );

    // Filter upcoming reservations
    const upcoming = reservationModels.filter((r) => r.isUpcoming());

    return upcoming;
  } finally {
    client.release();
  }
}
```

---

## Best Practices

### 1. Always Release Clients

```typescript
const client = await pool.getClient();
try {
  // Your queries
} finally {
  client.release(); // Always release
}
```

### 2. Use Transactions for Multi-Step Operations

```typescript
await pool.transaction(async (client) => {
  // Multiple queries automatically rolled back on error
});
```

### 3. Validate Data Before Database Operations

```typescript
const reservation = new Reservation(data);
const validation = reservation.validate();
if (!validation.isValid) {
  return errorResponse(validation.errors);
}
```

### 4. Use Query Service for Type Safety

```typescript
// Good - fully typed
const restaurants = await DatabaseQueryService.getRestaurants(client);

// Avoid - raw queries lose type safety
const restaurants = await client.query('SELECT * FROM restaurants');
```

### 5. Handle Database Errors Gracefully

```typescript
try {
  const restaurant = await DatabaseQueryService.createRestaurant(client, data);
} catch (error) {
  if (error.code === '23505') { // Unique violation
    return errorResponse('Restaurant already exists');
  }
  throw error;
}
```

### 6. Use Model Methods for Business Logic

```typescript
// Good - uses model methods
if (reservation.canBeCancelled()) {
  await updateStatus(id, CANCELLED);
}

// Avoid - hard-coded logic
if (reservation.status !== COMPLETED && reservation.status !== CANCELLED) {
  // ...
}
```

---

## Common Patterns

### Pattern 1: Create with Validation

```typescript
const input = req.body;
const model = new Restaurant({ id: '', created_at: new Date(), updated_at: new Date(), ...input });
const validation = model.validate();
if (!validation.isValid) return res.status(400).json({ errors: validation.errors });
const created = await queryService.create(client, input);
return res.status(201).json(created);
```

### Pattern 2: Check Availability Before Booking

```typescript
const tables = await queryService.getAvailableTables(client, restaurantId, partySize);
const conflicts = await queryService.getConflictingReservations(client, tableId, date, start, end);
if (conflicts.length === 0) {
  // Safe to book
}
```

### Pattern 3: Update Status with Validation

```typescript
const reservation = new Reservation(data);
if (reservation.canBeCheckedIn()) {
  await queryService.updateStatus(client, id, CHECKED_IN);
}
```

---

## Related Files

- Models: [src/models/](../../models/)
- Database utilities: [src/database/](../../database/)
- Configuration: [src/config/env.ts](../../config/env.ts)
- Examples: [src/examples/DatabaseUsageExample.ts](../../examples/DatabaseUsageExample.ts)
- Schema: [src/database/SCHEMA_DOCUMENTATION.md](../../database/SCHEMA_DOCUMENTATION.md)
