# Database Models & Configuration Summary

## Quick Reference

### Models Created

#### 1. Restaurant Model
- **File**: `src/models/Restaurant.ts`
- **Interfaces**: `IRestaurant`, `IRestaurantInput`, `IRestaurantWithTables`
- **Class**: `Restaurant` with validation and helper methods
- **Methods**: `isOpenNow()`, `validate()`

#### 2. Table Model
- **File**: `src/models/Table.ts`
- **Interfaces**: `ITable`, `ITableInput`, `ITableWithRestaurant`
- **Class**: `Table` with availability management
- **Methods**: `canAccommodate()`, `setAvailable()`, `getRemainingCapacity()`, `validate()`

#### 3. Reservation Model
- **File**: `src/models/Reservation.ts`
- **Interfaces**: `IReservation`, `IReservationInput`, `IReservationWithRelationships`
- **Enum**: `ReservationStatus` (pending, confirmed, checked_in, completed, cancelled, no_show)
- **Class**: `Reservation` with business logic
- **Methods**: `calculateDuration()`, `isUpcoming()`, `isInProgress()`, `hasPassed()`, `canBeCancelled()`, `canBeCheckedIn()`, `conflictsWith()`, `validate()`

### Configuration Files

#### 1. Environment Configuration
- **File**: `src/config/env.ts`
- **Exports**:
  - `AppConfig` interface
  - `loadConfig()` - Loads and validates env variables
  - `getConfig()` - Singleton instance
  - `getDatabaseConnectionString()` - Helper for connection strings

#### 2. Database Connection Pool
- **File**: `src/database/pool.ts`
- **Class**: `DatabasePool`
- **Methods**: `connect()`, `getClient()`, `query()`, `transaction()`, `close()`
- **Export**: `createDatabasePool()` - Factory function

#### 3. Query Service
- **File**: `src/database/queryService.ts`
- **Class**: `DatabaseQueryService` (all static methods)
- **Methods**:
  - Restaurants: `getRestaurants()`, `getRestaurantById()`, `createRestaurant()`
  - Tables: `getTablesByRestaurant()`, `getAvailableTables()`, `createTable()`
  - Reservations: `getReservationsByDate()`, `getUpcomingReservations()`, `getConflictingReservations()`, `createReservation()`, `updateReservationStatus()`, `assignTableToReservation()`, `getReservationById()`, `findReservationsByPhone()`
  - Statistics: `getRestaurantStats()`

### Environment Variables

```env
# Server
PORT=3000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=restaurant_db
DB_USER=postgres
DB_PASSWORD=your_password
DB_POOL_MAX=20
DB_IDLE_TIMEOUT=30000
DB_CONNECTION_TIMEOUT=2000

# API
API_PREFIX=/api/v1
JWT_SECRET=your_secret_key
JWT_EXPIRATION=24h
```

## Import Examples

```typescript
// Models
import { Restaurant, Table, Reservation, ReservationStatus } from './src/models';
import type { IRestaurant, ITable, IReservation } from './src/models';

// Database
import { createDatabasePool } from './src/database/pool';
import { DatabaseQueryService } from './src/database/queryService';

// Configuration
import { getConfig, loadConfig } from './src/config/env';
```

## Basic Usage Flow

```typescript
// 1. Initialize
const pool = createDatabasePool();
await pool.connect();
const config = getConfig();

// 2. Validate input
const input = { /* user input */ };
const model = new Restaurant({ id: '', created_at: new Date(), updated_at: new Date(), ...input });
const validation = model.validate();
if (!validation.isValid) throw new Error(validation.errors[0]);

// 3. Query database
const client = await pool.getClient();
try {
  const result = await DatabaseQueryService.createRestaurant(client, input);
} finally {
  client.release();
}

// 4. Shutdown
await pool.close();
```

## File Structure

```
src/
├── models/
│   ├── Restaurant.ts          # Restaurant model & interfaces
│   ├── Table.ts               # Table model & interfaces
│   ├── Reservation.ts         # Reservation model & interfaces
│   └── index.ts               # Export all models
├── database/
│   ├── pool.ts                # Connection pool manager
│   ├── queryService.ts        # Database query methods
│   ├── migrationRunner.ts     # Migration utilities
│   ├── migrations/            # SQL migration files
│   ├── seeds/                 # Sample data
│   ├── schema.sql             # Complete schema
│   ├── README.md              # Database setup guide
│   └── SCHEMA_DOCUMENTATION.md # Schema details
├── config/
│   └── env.ts                 # Environment configuration
├── MODELS_INTEGRATION_GUIDE.md # Detailed guide (this file)
└── examples/
    └── DatabaseUsageExample.ts # Usage examples
```

## Dependencies Added

- `pg` - PostgreSQL client for Node.js
- `@types/pg` - TypeScript types for pg

Install with:
```bash
npm install pg
npm install --save-dev @types/pg
```

## Next Steps

1. **Install Dependencies**
   ```bash
   npm install
   npm install pg
   npm install --save-dev @types/pg
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env with your PostgreSQL credentials
   ```

3. **Setup Database**
   ```bash
   # Create database
   createdb -U postgres restaurant_db
   
   # Run migrations
   psql -U postgres -d restaurant_db -f src/database/schema.sql
   ```

4. **Use in Controllers**
   ```typescript
   import { Restaurant } from './src/models';
   import { DatabaseQueryService } from './src/database/queryService';
   import { createDatabasePool } from './src/database/pool';
   
   const pool = createDatabasePool();
   // Your code here
   ```

## Related Documentation

- **Database Setup**: [src/database/README.md](src/database/README.md)
- **Full Model Guide**: [src/MODELS_INTEGRATION_GUIDE.md](src/MODELS_INTEGRATION_GUIDE.md)
- **Schema Details**: [src/database/SCHEMA_DOCUMENTATION.md](src/database/SCHEMA_DOCUMENTATION.md)
- **Usage Examples**: [src/examples/DatabaseUsageExample.ts](src/examples/DatabaseUsageExample.ts)
