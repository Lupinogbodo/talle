// Migration runner utility for managing database migrations
// This utility helps run SQL migration files in order

import fs from 'fs';
import path from 'path';

export interface MigrationRunner {
  runMigrations(client: any): Promise<void>;
  runMigration(client: any, filename: string): Promise<void>;
}

/**
 * Database Migration Runner
 * Executes SQL migration files in order
 */
export class DatabaseMigrationRunner implements MigrationRunner {
  private migrationsDir: string;

  constructor(migrationsDir: string = path.join(__dirname, '../migrations')) {
    this.migrationsDir = migrationsDir;
  }

  /**
   * Run all migrations in the migrations directory
   * @param client - PostgreSQL client or pool
   */
  async runMigrations(client: any): Promise<void> {
    try {
      const files = fs.readdirSync(this.migrationsDir)
        .filter(file => file.endsWith('.sql'))
        .sort();

      if (files.length === 0) {
        console.log('No migration files found');
        return;
      }

      console.log(`Found ${files.length} migration files`);

      for (const file of files) {
        await this.runMigration(client, file);
      }

      console.log('All migrations completed successfully');
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  /**
   * Run a single migration file
   * @param client - PostgreSQL client or pool
   * @param filename - Name of the migration file
   */
  async runMigration(client: any, filename: string): Promise<void> {
    const filepath = path.join(this.migrationsDir, filename);

    try {
      if (!fs.existsSync(filepath)) {
        throw new Error(`Migration file not found: ${filename}`);
      }

      const sql = fs.readFileSync(filepath, 'utf-8');

      if (!sql.trim()) {
        console.log(`Skipping empty migration: ${filename}`);
        return;
      }

      console.log(`Running migration: ${filename}`);
      await client.query(sql);
      console.log(`Completed migration: ${filename}`);
    } catch (error) {
      console.error(`Failed to run migration ${filename}:`, error);
      throw error;
    }
  }

  /**
   * Seed sample data for development
   * @param client - PostgreSQL client or pool
   */
  async seedSampleData(client: any): Promise<void> {
    const seedFile = path.join(this.migrationsDir, '..', 'seeds', 'sample_data.sql');

    try {
      if (!fs.existsSync(seedFile)) {
        console.log('Seed file not found, skipping sample data insertion');
        return;
      }

      const sql = fs.readFileSync(seedFile, 'utf-8');
      console.log('Seeding sample data...');
      await client.query(sql);
      console.log('Sample data seeded successfully');
    } catch (error) {
      console.error('Failed to seed sample data:', error);
      throw error;
    }
  }
}

/**
 * Validate database connection and version
 * @param client - PostgreSQL client or pool
 */
export async function validateDatabaseConnection(client: any): Promise<boolean> {
  try {
    const result = await client.query('SELECT version()');
    console.log('Database connected:', result.rows[0].version);
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

/**
 * Drop all database objects (for testing/cleanup)
 * WARNING: This will delete all tables and data
 * @param client - PostgreSQL client or pool
 */
export async function dropAllObjects(client: any): Promise<void> {
  try {
    console.log('WARNING: Dropping all database objects...');
    
    // Drop triggers first
    await client.query(`
      DROP TRIGGER IF EXISTS reservations_calculate_duration_trigger ON reservations;
      DROP TRIGGER IF EXISTS reservations_updated_at_trigger ON reservations;
      DROP TRIGGER IF EXISTS tables_updated_at_trigger ON tables;
      DROP TRIGGER IF EXISTS restaurants_updated_at_trigger ON restaurants;
    `);

    // Drop functions
    await client.query(`
      DROP FUNCTION IF EXISTS calculate_reservation_duration();
      DROP FUNCTION IF EXISTS update_reservations_updated_at();
      DROP FUNCTION IF EXISTS update_tables_updated_at();
      DROP FUNCTION IF EXISTS update_restaurants_updated_at();
    `);

    // Drop tables (in reverse order of creation)
    await client.query('DROP TABLE IF EXISTS reservations');
    await client.query('DROP TABLE IF EXISTS tables');
    await client.query('DROP TABLE IF EXISTS restaurants');

    // Drop enum type
    await client.query('DROP TYPE IF EXISTS reservation_status');

    console.log('All database objects dropped successfully');
  } catch (error) {
    console.error('Failed to drop database objects:', error);
    throw error;
  }
}
