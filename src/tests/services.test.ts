// Service Layer Unit Tests
// Tests for TableAvailabilityService with mocked database

import { TableAvailabilityService } from '../services/TableAvailabilityService';
import { ValidationError, DatabaseError } from '../errors/CustomErrors';
import { PoolClient } from 'pg';

// Mock PoolClient
const mockClient: Partial<PoolClient> = {
  query: jest.fn(),
};

describe('TableAvailabilityService - Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('checkAvailability', () => {
    it('should throw ValidationError for invalid party size', async () => {
      const result = TableAvailabilityService.checkAvailability(
        mockClient as PoolClient,
        'rest-1',
        0, // Invalid party size
        '2026-01-20',
        '19:00',
        120
      );

      await expect(result).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid duration', async () => {
      const result = TableAvailabilityService.checkAvailability(
        mockClient as PoolClient,
        'rest-1',
        4,
        '2026-01-20',
        '19:00',
        -30 // Invalid duration
      );

      await expect(result).rejects.toThrow(ValidationError);
    });

    it('should return empty availableTables for no matching capacity', async () => {
      // Mock tables query
      (mockClient.query as jest.Mock).mockResolvedValueOnce({
        rows: [], // No tables
      });

      const result = await TableAvailabilityService.checkAvailability(
        mockClient as PoolClient,
        'rest-1',
        4,
        '2026-01-20',
        '19:00',
        120
      );

      expect(result.availableTables).toEqual([]);
      expect(result.totalTablesChecked).toBe(0);
    });
  });

  describe('isValidTimeFormat', () => {
    it('should throw ValidationError for invalid time format', () => {
      expect(() => TableAvailabilityService.isValidTimeFormat('25:00')).toThrow(
        ValidationError
      );
      expect(() => TableAvailabilityService.isValidTimeFormat('19:60')).toThrow(
        ValidationError
      );
      expect(() => TableAvailabilityService.isValidTimeFormat('invalid')).toThrow(
        ValidationError
      );
    });

    it('should accept valid time formats', () => {
      expect(() => TableAvailabilityService.isValidTimeFormat('19:00')).not.toThrow();
      expect(() => TableAvailabilityService.isValidTimeFormat('09:30')).not.toThrow();
      expect(() => TableAvailabilityService.isValidTimeFormat('23:59')).not.toThrow();
    });
  });

  describe('isValidDateFormat', () => {
    it('should throw ValidationError for invalid date format', () => {
      expect(() => TableAvailabilityService.isValidDateFormat('2026/01/20')).toThrow(
        ValidationError
      );
      expect(() => TableAvailabilityService.isValidDateFormat('01-20-2026')).toThrow(
        ValidationError
      );
      expect(() => TableAvailabilityService.isValidDateFormat('2026-13-01')).toThrow(
        ValidationError
      );
    });

    it('should accept valid date formats', () => {
      expect(() => TableAvailabilityService.isValidDateFormat('2026-01-20')).not.toThrow();
      expect(() => TableAvailabilityService.isValidDateFormat('2026-12-31')).not.toThrow();
    });
  });

  describe('isFutureDate', () => {
    it('should throw ValidationError for past dates', () => {
      const pastDate = '2020-01-01';
      expect(() => TableAvailabilityService.isFutureDate(pastDate)).toThrow(
        ValidationError
      );
    });

    it('should accept future dates', () => {
      const futureDate = '2026-12-31';
      expect(() => TableAvailabilityService.isFutureDate(futureDate)).not.toThrow();
    });

    it('should accept today\'s date', () => {
      const today = new Date().toISOString().split('T')[0];
      expect(() => TableAvailabilityService.isFutureDate(today)).not.toThrow();
    });
  });
});
