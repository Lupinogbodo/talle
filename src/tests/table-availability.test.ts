// Unit Tests for Table Availability Service
// Tests with mocked database calls

import { TableAvailabilityService } from '../services/TableAvailabilityService';
import { ValidationError, DatabaseError } from '../errors/CustomErrors';
import { PoolClient } from 'pg';
import { ReservationStatus } from '../models/Reservation';

// Mock database client
const mockClient = {
  query: jest.fn(),
} as unknown as PoolClient;

describe('TableAvailabilityService - Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================================
  // INPUT VALIDATION TESTS
  // ============================================================================

  describe('Input Validation', () => {
    it('should throw ValidationError if party size is 0', () => {
      expect(
        TableAvailabilityService.checkAvailability(
          mockClient,
          'rest-1',
          0,
          '2026-01-20',
          '19:00',
          120
        )
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError if party size is negative', () => {
      expect(
        TableAvailabilityService.checkAvailability(
          mockClient,
          'rest-1',
          -5,
          '2026-01-20',
          '19:00',
          120
        )
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError if duration is 0', () => {
      expect(
        TableAvailabilityService.checkAvailability(
          mockClient,
          'rest-1',
          4,
          '2026-01-20',
          '19:00',
          0
        )
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError if duration is negative', () => {
      expect(
        TableAvailabilityService.checkAvailability(
          mockClient,
          'rest-1',
          4,
          '2026-01-20',
          '19:00',
          -60
        )
      ).rejects.toThrow(ValidationError);
    });
  });

  // ============================================================================
  // TIME FORMAT VALIDATION TESTS
  // ============================================================================

  describe('Time Format Validation', () => {
    it('should accept valid time format HH:MM', () => {
      expect(TableAvailabilityService.isValidTimeFormat('14:30')).toBe(true);
      expect(TableAvailabilityService.isValidTimeFormat('09:15')).toBe(true);
      expect(TableAvailabilityService.isValidTimeFormat('23:59')).toBe(true);
      expect(TableAvailabilityService.isValidTimeFormat('00:00')).toBe(true);
    });

    it('should throw ValidationError for invalid hour', () => {
      expect(() => TableAvailabilityService.isValidTimeFormat('25:00')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidTimeFormat('-1:00')).toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid minute', () => {
      expect(() => TableAvailabilityService.isValidTimeFormat('14:60')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidTimeFormat('14:-5')).toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid format', () => {
      expect(() => TableAvailabilityService.isValidTimeFormat('14-30')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidTimeFormat('1430')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidTimeFormat('14:30:00')).toThrow(ValidationError);
    });
  });

  // ============================================================================
  // DATE FORMAT VALIDATION TESTS
  // ============================================================================

  describe('Date Format Validation', () => {
    it('should accept valid date format YYYY-MM-DD', () => {
      expect(TableAvailabilityService.isValidDateFormat('2026-01-20')).toBe(true);
      expect(TableAvailabilityService.isValidDateFormat('2025-12-31')).toBe(true);
      expect(TableAvailabilityService.isValidDateFormat('2026-02-28')).toBe(true);
    });

    it('should throw ValidationError for invalid date format', () => {
      expect(() => TableAvailabilityService.isValidDateFormat('01-20-2026')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidDateFormat('2026/01/20')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidDateFormat('20-01-2026')).toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid date values', () => {
      expect(() => TableAvailabilityService.isValidDateFormat('2026-13-01')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidDateFormat('2026-00-15')).toThrow(ValidationError);
      expect(() => TableAvailabilityService.isValidDateFormat('2026-02-30')).toThrow(ValidationError);
    });
  });

  // ============================================================================
  // FUTURE DATE VALIDATION TESTS
  // ============================================================================

  describe('Future Date Validation', () => {
    it('should accept dates in the future', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      const dateStr = futureDate.toISOString().split('T')[0];

      expect(TableAvailabilityService.isFutureDate(dateStr)).toBe(true);
    });

    it('should throw ValidationError for dates in the past', () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      const dateStr = pastDate.toISOString().split('T')[0];

      expect(() => TableAvailabilityService.isFutureDate(dateStr)).toThrow(ValidationError);
    });

    it('should accept today as valid reservation date', () => {
      const today = new Date();
      const dateStr = today.toISOString().split('T')[0];

      expect(TableAvailabilityService.isFutureDate(dateStr)).toBe(true);
    });
  });

  // ============================================================================
  // TABLE AVAILABILITY CALCULATION TESTS
  // ============================================================================

  describe('Availability Calculation with Mocked Database', () => {
    it('should filter tables by capacity requirement', async () => {
      // Mock database response
      (mockClient.query as jest.Mock).mockResolvedValueOnce({
        rows: [
          {
            id: 'table-1',
            restaurant_id: 'rest-1',
            table_number: 1,
            capacity: 4,
            location: 'Window',
            is_available: true,
            created_at: new Date(),
            updated_at: new Date(),
          },
          {
            id: 'table-2',
            restaurant_id: 'rest-1',
            table_number: 2,
            capacity: 2,
            location: 'Corner',
            is_available: true,
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
      });

      // Mock conflict check - no conflicts
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [{ conflict_count: '0' }] });
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [{ conflict_count: '0' }] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        4, // Party size 4
        '2026-01-20',
        '19:00',
        120
      );

      // Only table-1 (capacity 4) should be available, not table-2 (capacity 2)
      expect(result.availableTables).toHaveLength(1);
      expect(result.availableTables[0].id).toBe('table-1');
    });

    it('should exclude tables with conflicting reservations', async () => {
      // Mock database response
      (mockClient.query as jest.Mock).mockResolvedValueOnce({
        rows: [
          {
            id: 'table-1',
            restaurant_id: 'rest-1',
            table_number: 1,
            capacity: 4,
            location: 'Window',
            is_available: true,
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
      });

      // Mock conflict check - has conflict
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [{ conflict_count: '1' }] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        4,
        '2026-01-20',
        '19:00',
        120
      );

      // No tables available due to conflict
      expect(result.availableTables).toHaveLength(0);
    });

    it('should return accurate availability result structure', async () => {
      // Mock database response
      (mockClient.query as jest.Mock).mockResolvedValueOnce({
        rows: [
          {
            id: 'table-1',
            restaurant_id: 'rest-1',
            table_number: 1,
            capacity: 4,
            location: 'Window',
            is_available: true,
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
      });

      // Mock conflict check
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [{ conflict_count: '0' }] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        2,
        '2026-01-20',
        '19:00',
        120
      );

      expect(result).toHaveProperty('restaurantId', 'rest-1');
      expect(result).toHaveProperty('requestedDate', '2026-01-20');
      expect(result).toHaveProperty('requestedStartTime', '19:00');
      expect(result).toHaveProperty('requestedEndTime');
      expect(result).toHaveProperty('requestedPartySize', 2);
      expect(result).toHaveProperty('bufferMinutes', 15);
      expect(result).toHaveProperty('availableTables');
      expect(result).toHaveProperty('totalTablesChecked', 1);
    });

    it('should calculate correct end time', async () => {
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        2,
        '2026-01-20',
        '19:00',
        120 // 2 hours
      );

      expect(result.requestedEndTime).toBe('21:00');
    });

    it('should handle different start times correctly', async () => {
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        2,
        '2026-01-20',
        '18:30',
        90 // 1.5 hours
      );

      expect(result.requestedStartTime).toBe('18:30');
      expect(result.requestedEndTime).toBe('20:00');
    });

    it('should include remaining capacity in available tables', async () => {
      (mockClient.query as jest.Mock).mockResolvedValueOnce({
        rows: [
          {
            id: 'table-1',
            restaurant_id: 'rest-1',
            table_number: 1,
            capacity: 4,
            location: 'Window',
            is_available: true,
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
      });

      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [{ conflict_count: '0' }] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        2, // Party size 2 for table capacity 4
        '2026-01-20',
        '19:00',
        120
      );

      const availableTable = result.availableTables[0];
      expect(availableTable.remainingCapacity).toBe(2); // 4 - 2 = 2
      expect(availableTable.availableFrom).toBe('19:00');
      expect(availableTable.availableUntil).toBe('21:00');
    });
  });

  // ============================================================================
  // BUFFER TIME TESTS
  // ============================================================================

  describe('Buffer Time Handling', () => {
    it('should apply default buffer time of 15 minutes', async () => {
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        2,
        '2026-01-20',
        '19:00',
        120
      );

      expect(result.bufferMinutes).toBe(15);
    });

    it('should allow custom buffer time', async () => {
      (mockClient.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient,
        'rest-1',
        2,
        '2026-01-20',
        '19:00',
        120,
        30 // Custom buffer
      );

      expect(result.bufferMinutes).toBe(30);
    });
  });

  // ============================================================================
  // ERROR HANDLING TESTS
  // ============================================================================

  describe('Error Handling', () => {
    it('should throw DatabaseError if database query fails', async () => {
      (mockClient.query as jest.Mock).mockRejectedValueOnce(
        new Error('Database connection failed')
      );

      await expect(
        TableAvailabilityService.checkAvailability(
          mockClient,
          'rest-1',
          2,
          '2026-01-20',
          '19:00',
          120
        )
      ).rejects.toThrow(DatabaseError);
    });

    it('should include context in ValidationError', () => {
      try {
        TableAvailabilityService.isValidTimeFormat('25:00');
        fail('Should have thrown ValidationError');
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as any).details).toBeDefined();
      }
    });
  });
});
