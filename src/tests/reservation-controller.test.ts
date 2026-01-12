// Unit Tests for Reservation Controller
// Tests with mocked database and dependencies

import { ReservationController } from '../controllers/ReservationController';
import { Request, Response } from 'express';
import { NotFoundError, ValidationError, ConflictError, DatabaseError } from '../errors/CustomErrors';
import { ReservationStatus } from '../models/Reservation';
import { DatabaseQueryService } from '../database/queryService';
import { TableAvailabilityService } from '../services/TableAvailabilityService';

// Mock dependencies
jest.mock('../database/pool');
jest.mock('../database/queryService');
jest.mock('../services/TableAvailabilityService');
jest.mock('../services/Logger');

describe('ReservationController - Unit Tests', () => {
  let controller: ReservationController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    controller = new ReservationController();
    mockRequest = {
      body: {},
      params: {},
      query: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    jest.clearAllMocks();
  });

  // ============================================================================
  // CREATE RESERVATION TESTS
  // ============================================================================

  describe('createReservation', () => {
    it('should create a reservation with valid data', async () => {
      mockRequest.params = { restaurantId: 'rest-1' };
      mockRequest.body = {
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        duration_minutes: 120,
        special_requests: 'Window seat',
      };

      const mockRestaurant = {
        id: 'rest-1',
        name: 'Test Restaurant',
        address: '123 Main St',
        city: 'Test City',
        phone: '+1-555-0100',
        email: 'test@restaurant.com',
        opening_time: '11:00',
        closing_time: '23:00',
        total_tables: 10,
        capacity: 40,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockAvailabilityResult = {
        restaurantId: 'rest-1',
        requestedDate: '2026-01-20',
        requestedStartTime: '19:00',
        requestedEndTime: '21:00',
        requestedPartySize: 4,
        bufferMinutes: 15,
        availableTables: [
          {
            id: 'table-1',
            restaurant_id: 'rest-1',
            table_number: 1,
            capacity: 4,
            location: 'Window',
            is_available: true,
            remainingCapacity: 0,
            availableFrom: '19:00',
            availableUntil: '21:00',
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
        totalTablesChecked: 1,
      };

      const mockReservation = {
        id: 'res-1',
        restaurant_id: 'rest-1',
        table_id: 'table-1',
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        end_time: '21:00',
        duration_minutes: 120,
        special_requests: 'Window seat',
        status: ReservationStatus.PENDING,
        created_at: new Date(),
        updated_at: new Date(),
      };

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(mockRestaurant);
      jest.spyOn(TableAvailabilityService, 'checkAvailability').mockResolvedValueOnce(mockAvailabilityResult);

      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rows: [{ id: 'table-1' }] }) // Lock table
          .mockResolvedValueOnce({ rows: [] }) // Check conflicts
          .mockResolvedValueOnce({ rows: [mockReservation] }), // Create reservation
        release: jest.fn(),
      };

      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await controller.createReservation(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Reservation created successfully',
        })
      );
    });

    it('should throw NotFoundError if restaurant does not exist', async () => {
      mockRequest.params = { restaurantId: 'non-existent' };
      mockRequest.body = {
        customer_name: 'John Doe',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        duration_minutes: 120,
      };

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(null);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.createReservation(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(NotFoundError);

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw ValidationError if reservation time is outside operating hours', async () => {
      mockRequest.params = { restaurantId: 'rest-1' };
      mockRequest.body = {
        customer_name: 'John Doe',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '23:30', // After closing at 23:00
        duration_minutes: 120,
      };

      const mockRestaurant = {
        id: 'rest-1',
        name: 'Test Restaurant',
        address: '123 Main St',
        city: 'Test City',
        phone: '+1-555-0100',
        email: 'test@restaurant.com',
        opening_time: '11:00',
        closing_time: '23:00',
        total_tables: 10,
        capacity: 40,
        created_at: new Date(),
        updated_at: new Date(),
      };

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(mockRestaurant);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.createReservation(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(ValidationError);

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw ConflictError if no tables available', async () => {
      mockRequest.params = { restaurantId: 'rest-1' };
      mockRequest.body = {
        customer_name: 'John Doe',
        phone: '+1-555-1234',
        party_size: 10,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        duration_minutes: 120,
      };

      const mockRestaurant = {
        id: 'rest-1',
        name: 'Test Restaurant',
        address: '123 Main St',
        city: 'Test City',
        phone: '+1-555-0100',
        email: 'test@restaurant.com',
        opening_time: '11:00',
        closing_time: '23:00',
        total_tables: 10,
        capacity: 40,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockAvailabilityResult = {
        restaurantId: 'rest-1',
        requestedDate: '2026-01-20',
        requestedStartTime: '19:00',
        requestedEndTime: '21:00',
        requestedPartySize: 10,
        bufferMinutes: 15,
        availableTables: [], // No available tables
        totalTablesChecked: 5,
      };

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(mockRestaurant);
      jest.spyOn(TableAvailabilityService, 'checkAvailability').mockResolvedValueOnce(mockAvailabilityResult);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.createReservation(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(ConflictError);

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should handle double-booking attempt with transaction rollback', async () => {
      mockRequest.params = { restaurantId: 'rest-1' };
      mockRequest.body = {
        customer_name: 'John Doe',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        duration_minutes: 120,
        table_id: 'table-1',
      };

      const mockRestaurant = {
        id: 'rest-1',
        name: 'Test Restaurant',
        address: '123 Main St',
        city: 'Test City',
        phone: '+1-555-0100',
        email: 'test@restaurant.com',
        opening_time: '11:00',
        closing_time: '23:00',
        total_tables: 10,
        capacity: 40,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockAvailabilityResult = {
        restaurantId: 'rest-1',
        requestedDate: '2026-01-20',
        requestedStartTime: '19:00',
        requestedEndTime: '21:00',
        requestedPartySize: 4,
        bufferMinutes: 15,
        availableTables: [
          {
            id: 'table-1',
            restaurant_id: 'rest-1',
            table_number: 1,
            capacity: 4,
            location: 'Window',
            is_available: true,
            remainingCapacity: 0,
            availableFrom: '19:00',
            availableUntil: '21:00',
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
        totalTablesChecked: 1,
      };

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(mockRestaurant);
      jest.spyOn(TableAvailabilityService, 'checkAvailability').mockResolvedValueOnce(mockAvailabilityResult);
      jest.spyOn(DatabaseQueryService, 'getConflictingReservations').mockResolvedValueOnce(
        [{ id: 'existing-res' } as any] // Conflict detected
      );

      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rows: [{ id: 'table-1' }] }) // Lock table
          .mockResolvedValueOnce({ rows: [{ id: 'existing-res' }] }), // Check conflicts - found!
        release: jest.fn(),
      };

      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.createReservation(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(ConflictError);

      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // GET RESERVATION TESTS
  // ============================================================================

  describe('getReservationById', () => {
    it('should retrieve a reservation with full details', async () => {
      mockRequest.params = { reservationId: 'res-1' };

      const mockReservationData = {
        id: 'res-1',
        restaurant_id: 'rest-1',
        table_id: 'table-1',
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        end_time: '21:00',
        duration_minutes: 120,
        special_requests: 'Window seat',
        status: ReservationStatus.CONFIRMED,
        created_at: new Date(),
        updated_at: new Date(),
        table_number: 1,
        table_capacity: 4,
        location: 'Window',
        restaurant_name: 'Test Restaurant',
        address: '123 Main St',
        city: 'Test City',
        restaurant_phone: '+1-555-0100',
        opening_time: '11:00',
        closing_time: '23:00',
      };

      const mockClient = {
        query: jest.fn().mockResolvedValueOnce({
          rows: [mockReservationData],
        }),
        release: jest.fn(),
      };

      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await controller.getReservationById(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            id: 'res-1',
            customer_name: 'John Doe',
          }),
        })
      );
    });

    it('should throw NotFoundError if reservation does not exist', async () => {
      mockRequest.params = { reservationId: 'non-existent' };

      const mockClient = {
        query: jest.fn().mockResolvedValueOnce({ rows: [] }),
        release: jest.fn(),
      };

      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.getReservationById(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(NotFoundError);

      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // UPDATE RESERVATION STATUS TESTS
  // ============================================================================

  describe('updateReservationStatus', () => {
    it('should update reservation status with valid transition', async () => {
      mockRequest.params = { reservationId: 'res-1' };
      mockRequest.body = { status: ReservationStatus.CONFIRMED };

      const mockExistingReservation = {
        id: 'res-1',
        restaurant_id: 'rest-1',
        table_id: 'table-1',
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        end_time: '21:00',
        duration_minutes: 120,
        special_requests: 'Window seat',
        status: ReservationStatus.PENDING,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockUpdatedReservation = {
        ...mockExistingReservation,
        status: ReservationStatus.CONFIRMED,
      };

      jest.spyOn(DatabaseQueryService, 'getReservationById').mockResolvedValueOnce(mockExistingReservation);
      jest.spyOn(DatabaseQueryService, 'updateReservationStatus').mockResolvedValueOnce(mockUpdatedReservation);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await controller.updateReservationStatus(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Reservation updated successfully',
          data: expect.objectContaining({
            status: ReservationStatus.CONFIRMED,
          }),
        })
      );

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw NotFoundError if reservation does not exist', async () => {
      mockRequest.params = { reservationId: 'non-existent' };
      mockRequest.body = { status: ReservationStatus.CONFIRMED };

      jest.spyOn(DatabaseQueryService, 'getReservationById').mockResolvedValueOnce(null);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.updateReservationStatus(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(NotFoundError);

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw ValidationError for invalid status transition', async () => {
      mockRequest.params = { reservationId: 'res-1' };
      mockRequest.body = { status: ReservationStatus.COMPLETED };

      const mockExistingReservation = {
        id: 'res-1',
        restaurant_id: 'rest-1',
        table_id: 'table-1',
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        end_time: '21:00',
        duration_minutes: 120,
        special_requests: 'Window seat',
        status: ReservationStatus.PENDING, // Can't go directly from PENDING to COMPLETED
        created_at: new Date(),
        updated_at: new Date(),
      };

      jest.spyOn(DatabaseQueryService, 'getReservationById').mockResolvedValueOnce(mockExistingReservation);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.updateReservationStatus(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(ValidationError);

      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // CANCEL RESERVATION TESTS
  // ============================================================================

  describe('cancelReservation', () => {
    it('should cancel a pending reservation', async () => {
      mockRequest.params = { reservationId: 'res-1' };

      const mockReservation = {
        id: 'res-1',
        restaurant_id: 'rest-1',
        table_id: 'table-1',
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        end_time: '21:00',
        duration_minutes: 120,
        special_requests: 'Window seat',
        status: ReservationStatus.PENDING,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockCancelledReservation = {
        ...mockReservation,
        status: ReservationStatus.CANCELLED,
      };

      jest.spyOn(DatabaseQueryService, 'getReservationById').mockResolvedValueOnce(mockReservation);
      jest.spyOn(DatabaseQueryService, 'updateReservationStatus').mockResolvedValueOnce(mockCancelledReservation);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await controller.cancelReservation(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Reservation cancelled successfully',
          data: expect.objectContaining({
            status: ReservationStatus.CANCELLED,
          }),
        })
      );

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw ValidationError if trying to cancel completed reservation', async () => {
      mockRequest.params = { reservationId: 'res-1' };

      const mockReservation = {
        id: 'res-1',
        restaurant_id: 'rest-1',
        table_id: 'table-1',
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        phone: '+1-555-1234',
        party_size: 4,
        reservation_date: '2026-01-20',
        start_time: '19:00',
        end_time: '21:00',
        duration_minutes: 120,
        special_requests: 'Window seat',
        status: ReservationStatus.COMPLETED, // Can't cancel completed
        created_at: new Date(),
        updated_at: new Date(),
      };

      jest.spyOn(DatabaseQueryService, 'getReservationById').mockResolvedValueOnce(mockReservation);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.cancelReservation(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(ValidationError);

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw NotFoundError if reservation does not exist', async () => {
      mockRequest.params = { reservationId: 'non-existent' };

      jest.spyOn(DatabaseQueryService, 'getReservationById').mockResolvedValueOnce(null);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.cancelReservation(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(NotFoundError);

      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // AVAILABLE SLOTS TESTS
  // ============================================================================

  describe('getAvailableSlots', () => {
    it('should return available time slots', async () => {
      mockRequest.params = { restaurantId: 'rest-1' };
      mockRequest.query = {
        date: '2026-01-20',
        partySize: '4',
        duration: '120',
      };

      const mockRestaurant = {
        id: 'rest-1',
        name: 'Test Restaurant',
        address: '123 Main St',
        city: 'Test City',
        phone: '+1-555-0100',
        email: 'test@restaurant.com',
        opening_time: '11:00',
        closing_time: '23:00',
        total_tables: 10,
        capacity: 40,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockTables = [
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
      ];

      const mockReservations: any[] = [];

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(mockRestaurant);
      jest.spyOn(DatabaseQueryService, 'getTablesByRestaurant').mockResolvedValueOnce(mockTables);
      jest.spyOn(DatabaseQueryService, 'getReservationsByDate').mockResolvedValueOnce(mockReservations);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await controller.getAvailableSlots(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            date: '2026-01-20',
            partySize: 4,
            duration: 120,
            availableSlots: expect.any(Array),
          }),
        })
      );

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw NotFoundError if restaurant does not exist', async () => {
      mockRequest.params = { restaurantId: 'non-existent' };
      mockRequest.query = {
        date: '2026-01-20',
        partySize: '4',
        duration: '120',
      };

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(null);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.getAvailableSlots(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(NotFoundError);

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw ValidationError if party size exceeds capacity', async () => {
      mockRequest.params = { restaurantId: 'rest-1' };
      mockRequest.query = {
        date: '2026-01-20',
        partySize: '10',
        duration: '120',
      };

      const mockRestaurant = {
        id: 'rest-1',
        name: 'Test Restaurant',
        address: '123 Main St',
        city: 'Test City',
        phone: '+1-555-0100',
        email: 'test@restaurant.com',
        opening_time: '11:00',
        closing_time: '23:00',
        total_tables: 10,
        capacity: 40,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockTables = [
        {
          id: 'table-1',
          restaurant_id: 'rest-1',
          table_number: 1,
          capacity: 4, // Max capacity is 4
          location: 'Window',
          is_available: true,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ];

      jest.spyOn(DatabaseQueryService, 'getRestaurantById').mockResolvedValueOnce(mockRestaurant);
      jest.spyOn(DatabaseQueryService, 'getTablesByRestaurant').mockResolvedValueOnce(mockTables);

      const mockClient = { release: jest.fn() };
      (controller as any).pool = {
        getClient: jest.fn().mockResolvedValueOnce(mockClient),
      };

      await expect(
        controller.getAvailableSlots(
          mockRequest as Request,
          mockResponse as Response
        )
      ).rejects.toThrow(ValidationError);

      expect(mockClient.release).toHaveBeenCalled();
    });
  });
});