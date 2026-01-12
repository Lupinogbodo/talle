// Table Availability Service - Usage Examples
// Demonstrates how to use TableAvailabilityService

import { DatabasePool, DatabaseConfig } from '../database/pool';
import { TableAvailabilityService } from '../services/TableAvailabilityService';
import { IAvailableTableDetail } from '../services/TableAvailabilityService';

// Sample database config - replace with your actual config
const dbConfig: DatabaseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'restaurant_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
};

/**
 * Example 1: Check availability for a party of 4 on a specific date and time
 */
export async function exampleCheckAvailability() {
  const pool = new DatabasePool(dbConfig);
  await pool.connect();

  try {
    const client = await pool.getClient();
    try {
      const restaurantId = 'your-restaurant-id';
      const partySize = 4;
      const date = '2024-01-15'; // YYYY-MM-DD
      const startTime = '19:00'; // HH:MM (7 PM)
      const duration = 120; // minutes (2 hours)
      const bufferTime = 15; // minutes between bookings

      const result = await TableAvailabilityService.checkAvailability(
        client,
        restaurantId,
        partySize,
        date,
        startTime,
        duration,
        bufferTime
      );

      console.log('Availability Check Result:');
      console.log(`Date: ${result.requestedDate}`);
      console.log(`Time: ${result.requestedStartTime} - ${result.requestedEndTime}`);
      console.log(`Party Size: ${result.requestedPartySize}`);
      console.log(`Tables Checked: ${result.totalTablesChecked}`);
      console.log(`Available Tables: ${result.availableTables.length}`);
      console.log('');
      console.log('Available Tables:');
      result.availableTables.forEach((table: IAvailableTableDetail) => {
        console.log(`  - Table ${table.table_number}:`);
        console.log(`    Capacity: ${table.capacity}`);
        console.log(`    Location: ${table.location || 'Not specified'}`);
        console.log(`    Remaining Capacity: ${table.remainingCapacity}`);
      });
    } finally {
      client.release();
    }
  } finally {
    await pool.close();
  }
}

/**
 * Example 2: Get availability schedule for a specific table
 */
export async function exampleGetTableSchedule() {
  const pool = new DatabasePool(dbConfig);
  await pool.connect();

  try {
    const client = await pool.getClient();
    try {
      const tableId = 'your-table-id';
      const date = '2024-01-15';

      const schedule = await TableAvailabilityService.getTableAvailabilitySchedule(
        client,
        tableId,
        date
      );

      console.log(`Table ${tableId} Schedule for ${date}:`);
      if (schedule.length === 0) {
        console.log('  No reservations - Table is available all day');
      } else {
        schedule.forEach((slot) => {
          console.log(
            `  ${slot.startTime} - ${slot.endTime}: ${
              slot.isAvailable ? 'AVAILABLE' : 'BOOKED'
            }`
          );
        });
      }
    } finally {
      client.release();
    }
  } finally {
    await pool.close();
  }
}

/**
 * Example 3: Get next available time slots for a table
 */
export async function exampleGetAvailableSlots() {
  const pool = new DatabasePool(dbConfig);
  await pool.connect();

  try {
    const client = await pool.getClient();
    try {
      const tableId = 'your-table-id';
      const date = '2024-01-15';
      const restaurantOpens = '11:00';
      const restaurantCloses = '23:00';
      const slotDuration = 90; // 90-minute slots
      const bufferTime = 15; // 15-minute buffer between bookings

      const slots = await TableAvailabilityService.getNextAvailableSlots(
        client,
        tableId,
        date,
        restaurantOpens,
        restaurantCloses,
        slotDuration,
        bufferTime
      );

      console.log(
        `Available Slots for Table ${tableId} on ${date}:`
      );
      console.log(`(${slotDuration}-minute slots with ${bufferTime}-minute buffer)\n`);

      slots.forEach((slot) => {
        const status = slot.available ? '✓ AVAILABLE' : '✗ BOOKED';
        console.log(`  ${slot.startTime} - ${slot.endTime}: ${status}`);
      });
    } finally {
      client.release();
    }
  } finally {
    await pool.close();
  }
}

/**
 * Example 4: Validate dates and times before checking availability
 */
export async function exampleWithValidation() {
  const pool = new DatabasePool(dbConfig);
  await pool.connect();

  try {
    const date = '2024-01-15';
    const startTime = '19:00';

    // Validate date format
    if (!TableAvailabilityService.isValidDateFormat(date)) {
      console.error('Invalid date format. Use YYYY-MM-DD');
      return;
    }

    // Check if date is in the future
    if (!TableAvailabilityService.isFutureDate(date)) {
      console.error('Date must be in the future');
      return;
    }

    // Validate time format
    if (!TableAvailabilityService.isValidTimeFormat(startTime)) {
      console.error('Invalid time format. Use HH:MM');
      return;
    }

    // Proceed with availability check
    const client = await pool.getClient();
    try {
      const result = await TableAvailabilityService.checkAvailability(
        client,
        'your-restaurant-id',
        4,
        date,
        startTime,
        120
      );

      console.log(`Found ${result.availableTables.length} available tables`);
    } finally {
      client.release();
    }
  } finally {
    await pool.close();
  }
}

/**
 * Example 5: Compare availability for different party sizes
 */
export async function exampleComparePartySizes() {
  const pool = new DatabasePool(dbConfig);
  await pool.connect();

  try {
    const client = await pool.getClient();
    try {
      const restaurantId = 'your-restaurant-id';
      const date = '2024-01-15';
      const startTime = '19:00';
      const duration = 120;

      const partySizes = [2, 4, 6, 8];

      console.log(`Availability on ${date} at ${startTime}:\n`);

      for (const partySize of partySizes) {
        const result = await TableAvailabilityService.checkAvailability(
          client,
          restaurantId,
          partySize,
          date,
          startTime,
          duration
        );

        console.log(`Party of ${partySize}: ${result.availableTables.length} tables available`);
        if (result.availableTables.length > 0) {
          const smallestTable = result.availableTables.reduce(
            (min: IAvailableTableDetail, table: IAvailableTableDetail) =>
              table.capacity < min.capacity ? table : min
          );
          console.log(`  Smallest suitable table: #${smallestTable.table_number} (capacity: ${smallestTable.capacity})`);
        }
      }
    } finally {
      client.release();
    }
  } finally {
    await pool.close();
  }
}

/**
 * Example 6: Check availability with different buffer times
 */
export async function exampleWithDifferentBuffers() {
  const pool = new DatabasePool(dbConfig);
  await pool.connect();

  try {
    const client = await pool.getClient();
    try {
      const restaurantId = 'your-restaurant-id';
      const partySize = 4;
      const date = '2024-01-15';
      const startTime = '19:00';
      const duration = 120;

      const bufferTimes = [0, 15, 30, 45];

      console.log(`Availability comparison with different buffer times:\n`);

      for (const bufferTime of bufferTimes) {
        const result = await TableAvailabilityService.checkAvailability(
          client,
          restaurantId,
          partySize,
          date,
          startTime,
          duration,
          bufferTime
        );

        console.log(`Buffer: ${bufferTime}min → ${result.availableTables.length} tables available`);
      }
    } finally {
      client.release();
    }
  } finally {
    await pool.close();
  }
}
