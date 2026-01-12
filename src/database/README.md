# Database Setup Instructions

## Overview
This directory contains the PostgreSQL database schema, migrations, and utilities for the restaurant reservation API.

## Files

### Migrations
- `001_create_restaurants_table.sql` - Creates restaurants table with indexes and triggers
- `002_create_tables_table.sql` - Creates tables table with foreign keys and constraints
- `003_create_reservations_table.sql` - Creates reservations table with enums, indexes, and business logic triggers

### Seeds
- `sample_data.sql` - Sample data for development and testing

### Utilities
- `pool.ts` - PostgreSQL connection pool manager
- `migrationRunner.ts` - Migration execution utility
- `schema.sql` - Complete schema definition (all tables, constraints, triggers in one file)

### Documentation
- `SCHEMA_DOCUMENTATION.md` - Detailed schema documentation with design decisions and common queries

## Prerequisites

1. **PostgreSQL 12+** installed and running
2. **Node.js 14+** with npm or yarn
3. **pg** package installed: `npm install pg`

## Installation

### 1. Create Database

```bash
# Connect to PostgreSQL
psql -U postgres

# Create the database
CREATE DATABASE restaurant_db;
```

Or via command line:
```bash
createdb -U postgres restaurant_db
```

### 2. Update Environment Variables

Create a `.env` file with your database credentials:

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL credentials:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=restaurant_db
DB_USER=postgres
DB_PASSWORD=your_password
```

### 3. Install Dependencies

```bash
npm install pg
npm install --save-dev @types/pg
```

### 4. Run Migrations

#### Option A: Using CLI (psql)

```bash
# Run all migrations
psql -U postgres -d restaurant_db -f src/database/migrations/001_create_restaurants_table.sql
psql -U postgres -d restaurant_db -f src/database/migrations/002_create_tables_table.sql
psql -U postgres -d restaurant_db -f src/database/migrations/003_create_reservations_table.sql

# Optional: Seed sample data
psql -U postgres -d restaurant_db -f src/database/seeds/sample_data.sql
```

#### Option B: Using Node.js

Create a migration script (`scripts/migrate.ts`):

```typescript
import { DatabasePool } from './src/database/pool';
import { DatabaseMigrationRunner } from './src/database/migrationRunner';

async function runMigrations() {
  const pool = new DatabasePool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'restaurant_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  });

  try {
    await pool.connect();
    const runner = new DatabaseMigrationRunner();
    
    // Get a client from the pool
    const client = await pool.getClient();
    try {
      await runner.runMigrations(client);
      // Optional: seed sample data
      await runner.seedSampleData(client);
    } finally {
      client.release();
    }
  } finally {
    await pool.close();
  }
}

runMigrations().catch(console.error);
```

Run the migration script:
```bash
npx ts-node scripts/migrate.ts
```

### 5. Verify Installation

Connect to the database and verify tables:

```bash
psql -U postgres -d restaurant_db

# List tables
\dt

# List indexes
\di

# Check table structure
\d restaurants
\d tables
\d reservations
```

## Usage in Your Application

### Example: Initialize Database Connection

```typescript
import { createDatabasePool } from './src/database/pool';

const pool = createDatabasePool();

// In your app startup
async function startServer() {
  await pool.connect();
  // ... start Express server
}

// On shutdown
async function gracefulShutdown() {
  await pool.close();
}
```

### Example: Query Data

```typescript
import { createDatabasePool } from './src/database/pool';

const pool = createDatabasePool();

// Simple query
const restaurants = await pool.query('SELECT * FROM restaurants');

// Query with parameters (prevents SQL injection)
const result = await pool.query(
  'SELECT * FROM reservations WHERE restaurant_id = $1',
  ['restaurant-uuid']
);

// Transaction
await pool.transaction(async (client) => {
  await client.query('INSERT INTO restaurants (...) VALUES (...)');
  await client.query('INSERT INTO tables (...) VALUES (...)');
});
```

## Common Tasks

### Reset Database (Development Only)

```bash
# Drop all tables
dropdb -U postgres restaurant_db

# Recreate database
createdb -U postgres restaurant_db

# Run migrations again
psql -U postgres -d restaurant_db -f src/database/schema.sql
```

### Add New Migration

1. Create new file: `src/database/migrations/004_your_migration.sql`
2. Write SQL migration
3. Run: `psql -U postgres -d restaurant_db -f src/database/migrations/004_your_migration.sql`

### Query Reservations

```sql
-- Find reservations for a specific restaurant on a date
SELECT * FROM reservations
WHERE restaurant_id = 'restaurant-uuid'
  AND reservation_date = CURRENT_DATE
ORDER BY start_time;

-- Find available tables
SELECT * FROM tables
WHERE restaurant_id = 'restaurant-uuid'
  AND capacity >= 4
  AND is_available = true;

-- Find conflicting reservations
SELECT * FROM reservations
WHERE table_id = 'table-uuid'
  AND reservation_date = CURRENT_DATE
  AND NOT (end_time <= '19:00' OR start_time >= '20:00')
  AND status IN ('confirmed', 'checked_in');
```

## Troubleshooting

### Connection Refused
- Verify PostgreSQL is running: `sudo systemctl status postgresql` (Linux) or `brew services list` (Mac)
- Check credentials in `.env` file
- Verify database exists: `psql -U postgres -l`

### Migration Failed
- Check PostgreSQL version: `SELECT version();`
- Review migration file syntax
- Look for existing tables: `\dt` in psql
- Clear and restart: Drop database and recreate

### Performance Issues
- Run ANALYZE: `ANALYZE;` in psql
- Check indexes: `\di` in psql
- Review slow queries with `EXPLAIN ANALYZE`

## Database Maintenance

### Regular Backups

```bash
# Backup the database
pg_dump -U postgres restaurant_db > backup.sql

# Restore from backup
psql -U postgres restaurant_db < backup.sql
```

### Monitor Connections

```sql
SELECT * FROM pg_stat_activity;
```

### Analyze and Optimize

```sql
-- Analyze table statistics
ANALYZE;

-- Reindex if needed
REINDEX DATABASE restaurant_db;
```

## Reference

- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [pg Node.js Package](https://node-postgres.com/)
- [SQL Syntax Reference](https://www.postgresql.org/docs/current/sql-syntax.html)
