# Restaurant Reservation System - Database Schema

## Overview
This document describes the PostgreSQL database schema for the restaurant reservation system. The schema is designed to manage restaurants, their tables, and customer reservations with proper constraints and performance optimizations.

## Tables

### 1. Restaurants Table
Stores information about restaurants.

**Columns:**
- `id` (UUID, Primary Key) - Unique identifier, auto-generated
- `name` (VARCHAR 255) - Restaurant name (required)
- `address` (VARCHAR 500) - Physical address
- `city` (VARCHAR 100) - City location
- `phone` (VARCHAR 20) - Contact phone number
- `email` (VARCHAR 255) - Contact email with format validation
- `opening_time` (TIME) - Daily opening time (required)
- `closing_time` (TIME) - Daily closing time (required)
- `total_tables` (INTEGER) - Total number of tables (required, > 0)
- `capacity` (INTEGER) - Total seating capacity (required, > 0)
- `created_at` (TIMESTAMP) - Record creation timestamp
- `updated_at` (TIMESTAMP) - Last update timestamp

**Constraints:**
- `chk_total_tables_positive` - Ensures total_tables > 0
- `chk_capacity_positive` - Ensures capacity > 0
- `chk_valid_hours` - Ensures opening_time < closing_time
- `chk_email_format` - Validates email format (if provided)

**Indexes:**
- `idx_restaurants_name` - Query by restaurant name
- `idx_restaurants_city` - Query by city
- `idx_restaurants_email` - Query by email
- `idx_restaurants_created_at` - Query by creation date

**Triggers:**
- `restaurants_updated_at_trigger` - Automatically updates updated_at timestamp

---

### 2. Tables Table
Manages individual tables within a restaurant.

**Columns:**
- `id` (UUID, Primary Key) - Unique identifier, auto-generated
- `restaurant_id` (UUID, Foreign Key) - Reference to restaurants table
- `table_number` (INTEGER) - Table number within the restaurant (required)
- `capacity` (INTEGER) - Seating capacity of the table (required, > 0)
- `location` (VARCHAR 100) - Table location (e.g., "window", "patio")
- `is_available` (BOOLEAN) - Availability status (default: true)
- `created_at` (TIMESTAMP) - Record creation timestamp
- `updated_at` (TIMESTAMP) - Last update timestamp

**Constraints:**
- `fk_tables_restaurant_id` - Foreign key to restaurants (CASCADE delete)
- `chk_table_capacity_positive` - Ensures capacity > 0
- `chk_unique_table_number` - Ensures unique table numbers per restaurant

**Indexes:**
- `idx_tables_restaurant_id` - Query tables by restaurant
- `idx_tables_capacity` - Query by table capacity
- `idx_tables_is_available` - Query available tables
- `idx_tables_created_at` - Query by creation date
- `idx_tables_restaurant_available` - Composite index for available tables by restaurant

**Triggers:**
- `tables_updated_at_trigger` - Automatically updates updated_at timestamp

---

### 3. Reservations Table
Manages customer reservations for restaurant tables.

**Columns:**
- `id` (UUID, Primary Key) - Unique identifier, auto-generated
- `restaurant_id` (UUID, Foreign Key) - Reference to restaurants table
- `table_id` (UUID, Foreign Key) - Reference to tables table (nullable for pending reservations)
- `customer_name` (VARCHAR 255) - Customer name (required)
- `customer_email` (VARCHAR 255) - Customer email with format validation
- `phone` (VARCHAR 20) - Customer phone number (required)
- `party_size` (INTEGER) - Number of guests (required, > 0)
- `reservation_date` (DATE) - Date of reservation (required, must be >= today)
- `start_time` (TIME) - Reservation start time (required)
- `end_time` (TIME) - Reservation end time (required)
- `duration_minutes` (INTEGER) - Reservation duration in minutes (auto-calculated)
- `special_requests` (TEXT) - Special requests or notes
- `status` (ENUM) - Reservation status: pending, confirmed, checked_in, completed, cancelled, no_show
- `created_at` (TIMESTAMP) - Record creation timestamp
- `updated_at` (TIMESTAMP) - Last update timestamp

**Constraints:**
- `fk_reservations_restaurant_id` - Foreign key to restaurants (CASCADE delete)
- `fk_reservations_table_id` - Foreign key to tables (SET NULL on delete)
- `chk_party_size_positive` - Ensures party_size > 0
- `chk_valid_time_range` - Ensures start_time < end_time
- `chk_duration_positive` - Ensures duration_minutes > 0 (if provided)
- `chk_reservation_date_future` - Ensures reservation_date >= today
- `chk_email_format` - Validates customer email format (if provided)

**Indexes:**
- `idx_reservations_restaurant_id` - Query by restaurant
- `idx_reservations_table_id` - Query by table
- `idx_reservations_phone` - Query by customer phone
- `idx_reservations_status` - Query by reservation status
- `idx_reservations_reservation_date` - Query by reservation date
- `idx_reservations_created_at` - Query by creation date
- `idx_reservations_start_time` - Query by start time
- `idx_reservations_restaurant_date` - Composite: restaurant + date
- `idx_reservations_restaurant_status` - Composite: restaurant + status
- `idx_reservations_table_date_time` - Composite: table + date + time
- `idx_reservations_restaurant_date_status` - Composite: restaurant + date + status

**Triggers:**
- `reservations_updated_at_trigger` - Automatically updates updated_at timestamp
- `reservations_calculate_duration_trigger` - Automatically calculates duration_minutes if not provided

---

## Enums

### Reservation Status
```sql
CREATE TYPE reservation_status AS ENUM (
  'pending',      -- Reservation created but not confirmed
  'confirmed',    -- Reservation confirmed
  'checked_in',   -- Customer has checked in
  'completed',    -- Reservation completed
  'cancelled',    -- Reservation cancelled
  'no_show'       -- Customer didn't show up
);
```

---

## Key Design Decisions

### 1. UUID Primary Keys
- All tables use UUID for primary keys instead of auto-increment integers
- Provides better distributed system compatibility and security

### 2. Foreign Keys with Cascade Delete
- Deleting a restaurant cascades to all related tables and reservations
- Deleting a table sets reservation table_id to NULL (preserves reservation history)

### 3. Composite Indexes
- Optimizes common query patterns (e.g., find reservations for a specific restaurant on a specific date)
- Reduces query execution time for frequently used filters

### 4. Automatic Timestamps
- All tables have `created_at` and `updated_at` timestamps
- Triggers automatically update `updated_at` on modifications
- Useful for audit trails and recent updates queries

### 5. Business Rule Constraints
- CHECK constraints enforce business rules at the database level
- Prevents invalid data from being stored
- Examples: capacity > 0, party_size > 0, opening_time < closing_time

### 6. Email Validation
- Regex constraint validates email format
- Applied to both restaurants.email and reservations.customer_email
- Allows NULL values for optional email fields

### 7. Auto-Calculated Duration
- Reservation duration is automatically calculated from start_time and end_time
- Can be overridden by providing an explicit duration_minutes value

### 8. Nullable Table ID in Reservations
- Allows reservations to be created before a specific table is assigned
- Table can be assigned later during the confirmation process

---

## Common Queries

### Find available restaurants on a specific date
```sql
SELECT DISTINCT r.* 
FROM restaurants r
WHERE EXISTS (
  SELECT 1 FROM tables t WHERE t.restaurant_id = r.id AND t.is_available = true
)
ORDER BY r.name;
```

### Find available tables for a party size
```sql
SELECT t.* 
FROM tables t
WHERE t.restaurant_id = $1 
  AND t.capacity >= $2 
  AND t.is_available = true
ORDER BY t.capacity ASC;
```

### Find conflicting reservations for a table
```sql
SELECT * 
FROM reservations
WHERE table_id = $1 
  AND reservation_date = $2
  AND status IN ('confirmed', 'checked_in')
  AND NOT (end_time <= $3 OR start_time >= $4);
```

### Get all reservations for a restaurant on a specific date
```sql
SELECT * 
FROM reservations
WHERE restaurant_id = $1 
  AND reservation_date = $2
  AND status IN ('confirmed', 'checked_in')
ORDER BY start_time;
```

### Get upcoming reservations
```sql
SELECT * 
FROM reservations
WHERE restaurant_id = $1 
  AND (reservation_date > CURRENT_DATE OR (reservation_date = CURRENT_DATE AND start_time > CURRENT_TIME))
  AND status IN ('pending', 'confirmed')
ORDER BY reservation_date, start_time;
```

---

## Migration Strategy

Migrations are organized chronologically:
1. `001_create_restaurants_table.sql` - Create restaurants table
2. `002_create_tables_table.sql` - Create tables table
3. `003_create_reservations_table.sql` - Create reservations table

To run migrations:
```bash
psql -U username -d database_name -f migrations/001_create_restaurants_table.sql
psql -U username -d database_name -f migrations/002_create_tables_table.sql
psql -U username -d database_name -f migrations/003_create_reservations_table.sql
```

Or load the complete schema:
```bash
psql -U username -d database_name -f schema.sql
```

---

## Performance Considerations

1. **Indexes on Foreign Keys** - Automatically created for faster joins
2. **Composite Indexes** - Optimize multi-column WHERE clauses and JOINs
3. **Partial Indexes** - Consider adding for common queries like available tables
4. **Vacuuming** - Regular maintenance required for optimal performance
5. **Query Planning** - Use EXPLAIN ANALYZE to verify index usage

---

## Future Enhancements

1. **Audit Trail Table** - Track all changes to reservations
2. **Notifications Table** - Store customer notifications and preferences
3. **Payment Table** - Track deposits and payments
4. **Reviews Table** - Store customer reviews and ratings
5. **Blacklist Table** - Track customers with cancellation issues
6. **Operating Hours** - Support different hours for different days (array or separate table)
