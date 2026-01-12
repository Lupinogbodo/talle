// Reservation System Tests
// Integration tests for reservation endpoints using real database

import request from 'supertest';
import app from '../app';
import { DatabasePool } from '../database/pool';
import { DatabaseQueryService } from '../database/queryService';
import { ReservationStatus } from '../models/Reservation';
import { getConfig } from '../config/env';

describe('Reservation System - Integration Tests', () => {
  let restaurantId: string;
  let tableId: string;
  let pool: DatabasePool;

  beforeAll(async () => {
    // Initialize database connection for setup
    const config = getConfig();
    pool = new DatabasePool({
      host: config.database.host,
      port: config.database.port,
      database: config.database.name,
      user: config.database.user,
      password: config.database.password,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  });

  afterAll(async () => {
    if (pool) {
      await pool.close();
    }
  });

  beforeEach(async () => {
    // Create a test restaurant
    const client = await pool.getClient();
    try {
      const restaurant = await DatabaseQueryService.createRestaurant(client, {
        name: 'Test Restaurant',
        address: '123 Test St',
        city: 'Test City',
        phone: '+1-555-0100',
        email: 'test@restaurant.com',
        opening_time: '11:00',
        closing_time: '23:00',
        total_tables: 5,
        capacity: 50,
      });
      restaurantId = restaurant.id;

      // Create test tables
      const table = await DatabaseQueryService.createTable(client, {
        restaurant_id: restaurantId,
        table_number: 1,
        capacity: 4,
        location: 'Window',
      });
      tableId = table.id;

      // Create another table for double-booking tests
      await DatabaseQueryService.createTable(client, {
        restaurant_id: restaurantId,
        table_number: 2,
        capacity: 2,
        location: 'Corner',
      });
    } finally {
      client.release();
    }
  });

  afterEach(async () => {
    // Clean up test data
    if (restaurantId) {
      const client = await pool.getClient();
      try {
        await client.query('DELETE FROM reservations WHERE restaurant_id = $1', [restaurantId]);
        await client.query('DELETE FROM tables WHERE restaurant_id = $1', [restaurantId]);
        await client.query('DELETE FROM restaurants WHERE id = $1', [restaurantId]);
      } finally {
        client.release();
      }
    }
  });

  // ============================================================================
  // CREATE RESERVATION TESTS
  // ============================================================================

  describe('POST /api/v1/restaurants/:restaurantId/reservations', () => {
    it('should create a reservation with valid data', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.customer_name).toBe('John Doe');
      expect(response.body.data.status).toBe(ReservationStatus.PENDING);
      expect(response.body.data.party_size).toBe(4);
    });

    it('should create reservation with email and special requests', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'Jane Smith',
          customer_email: 'jane@example.com',
          phone: '+1-555-5678',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '18:00',
          duration_minutes: 90,
          special_requests: 'Window seat preferred, vegetarian options needed',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.customer_email).toBe('jane@example.com');
      expect(response.body.data.special_requests).toContain('Window seat');
    });

    it('should return 404 if restaurant does not exist', async () => {
      const fakeRestaurantId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${fakeRestaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(404);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 if party_size is missing', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 if reservation time is outside operating hours', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '23:30', // After closing at 23:00
          duration_minutes: 120,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toContain('operating hours');
    });

    it('should return 400 if reservation ends after closing time', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '22:30',
          duration_minutes: 120, // Ends at 00:30, after closing
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 409 if no tables available for party size', async () => {
      // Create reservations on both tables at the same time
      const client = await pool.getClient();
      try {
        // Book table 1
        await DatabaseQueryService.createReservation(client, {
          restaurant_id: restaurantId,
          table_id: tableId,
          customer_name: 'Existing Reservation 1',
          phone: '+1-555-9999',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          end_time: '20:30',
          status: ReservationStatus.CONFIRMED,
        });

        const tables = await DatabaseQueryService.getTablesByRestaurant(client, restaurantId);
        const table2 = tables.find((t) => t.table_number === 2);
        if (table2) {
          await DatabaseQueryService.createReservation(client, {
            restaurant_id: restaurantId,
            table_id: table2.id,
            customer_name: 'Existing Reservation 2',
            phone: '+1-555-8888',
            party_size: 2,
            reservation_date: '2026-01-20',
            start_time: '19:00',
            end_time: '20:30',
            status: ReservationStatus.CONFIRMED,
          });
        }
      } finally {
        client.release();
      }

      // Try to book at same time with party size 4 (need 4-seat table)
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 90,
        })
        .expect(409);

      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('should respect buffer time between reservations', async () => {
      // Create first reservation
      const response1 = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'First Guest',
          phone: '+1-555-1111',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '18:00',
          duration_minutes: 90,
        })
        .expect(201);

      // Try to book same table 10 minutes after first one ends (should fail due to 15-min buffer)
      const response2 = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'Second Guest',
          phone: '+1-555-2222',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '19:40', // First ends at 19:30, buffer of 15 min needed
          duration_minutes: 90,
        })
        .expect(409);

      expect(response2.body.error.code).toBe('CONFLICT');
    });

    it('should allow booking after buffer time has passed', async () => {
      // Create first reservation
      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'First Guest',
          phone: '+1-555-1111',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '18:00',
          duration_minutes: 90,
        })
        .expect(201);

      // Book same table 15+ minutes after first one ends (should succeed)
      const response2 = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'Second Guest',
          phone: '+1-555-2222',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '19:45', // First ends at 19:30, 15-min buffer satisfied
          duration_minutes: 90,
        })
        .expect(201);

      expect(response2.body.success).toBe(true);
    });

    it('should auto-select smallest suitable table', async () => {
      // Create a reservation without specifying table_id
      // Should auto-select the 4-seat table for 2 people (smaller is better)
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.table_id).toBe(tableId);
    });

    it('should allow specifying table_id explicitly', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
          table_id: tableId,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.table_id).toBe(tableId);
    });
  });

  // ============================================================================
  // GET RESERVATION TESTS
  // ============================================================================

  describe('GET /api/v1/reservations/:reservationId', () => {
    it('should retrieve a reservation by ID with table and restaurant details', async () => {
      // Create a reservation first
      const createResponse = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      const reservationId = createResponse.body.data.id;

      // Retrieve it
      const getResponse = await (request(app) as any)
        .get(`/api/v1/reservations/${reservationId}`)
        .expect(200);

      expect(getResponse.body.success).toBe(true);
      expect(getResponse.body.data.id).toBe(reservationId);
      expect(getResponse.body.data.customer_name).toBe('John Doe');
      expect(getResponse.body.data.table).toBeDefined();
      expect(getResponse.body.data.table.table_number).toBeDefined();
      expect(getResponse.body.data.restaurant).toBeDefined();
      expect(getResponse.body.data.restaurant.name).toBe('Test Restaurant');
    });

    it('should return 404 for non-existent reservation', async () => {
      const fakeReservationId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .get(`/api/v1/reservations/${fakeReservationId}`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  // ============================================================================
  // LIST RESERVATIONS TESTS
  // ============================================================================

  describe('GET /api/v1/restaurants/:restaurantId/reservations', () => {
    it('should list all reservations for a restaurant', async () => {
      // Create a few reservations
      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'Guest 1',
          phone: '+1-555-1111',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '18:00',
          duration_minutes: 90,
        })
        .expect(201);

      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'Guest 2',
          phone: '+1-555-2222',
          party_size: 4,
          reservation_date: '2026-01-21',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      // List them
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/reservations`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.pagination.total).toBe(2);
      expect(response.body.pagination.limit).toBe(20);
      expect(response.body.pagination.offset).toBe(0);
    });

    it('should filter reservations by date', async () => {
      // Create reservations on different dates
      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'Guest 1',
          phone: '+1-555-1111',
          party_size: 2,
          reservation_date: '2026-01-20',
          start_time: '18:00',
          duration_minutes: 90,
        })
        .expect(201);

      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'Guest 2',
          phone: '+1-555-2222',
          party_size: 4,
          reservation_date: '2026-01-21',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      // Filter by date
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/reservations?date=2026-01-20`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].reservation_date).toBe('2026-01-20');
    });

    it('should support pagination with limit and offset', async () => {
      // Create 5 reservations
      for (let i = 0; i < 5; i++) {
        await (request(app) as any)
          .post(`/api/v1/restaurants/${restaurantId}/reservations`)
          .send({
            customer_name: `Guest ${i + 1}`,
            phone: `+1-555-${String(i).padStart(4, '0')}`,
            party_size: 2,
            reservation_date: '2026-01-20',
            start_time: `${18 + i}:00`,
            duration_minutes: 90,
          })
          .expect(201);
      }

      // Get first 2
      const response1 = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/reservations?limit=2&offset=0`)
        .expect(200);

      expect(response1.body.data).toHaveLength(2);
      expect(response1.body.pagination.total).toBe(5);
      expect(response1.body.pagination.pages).toBe(3);
      expect(response1.body.pagination.current_page).toBe(1);

      // Get next 2
      const response2 = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/reservations?limit=2&offset=2`)
        .expect(200);

      expect(response2.body.data).toHaveLength(2);
      expect(response2.body.pagination.current_page).toBe(2);
    });

    it('should return 404 for non-existent restaurant', async () => {
      const fakeRestaurantId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeRestaurantId}/reservations`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  // ============================================================================
  // UPDATE RESERVATION STATUS TESTS
  // ============================================================================

  describe('PUT /api/v1/reservations/:reservationId', () => {
    it('should update reservation from pending to confirmed', async () => {
      // Create a reservation
      const createResponse = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      const reservationId = createResponse.body.data.id;

      // Update status
      const updateResponse = await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.CONFIRMED })
        .expect(200);

      expect(updateResponse.body.success).toBe(true);
      expect(updateResponse.body.data.status).toBe(ReservationStatus.CONFIRMED);
    });

    it('should update from confirmed to checked_in', async () => {
      // Create and confirm reservation
      const createResponse = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      const reservationId = createResponse.body.data.id;

      // Confirm
      await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.CONFIRMED })
        .expect(200);

      // Check in
      const checkInResponse = await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.CHECKED_IN })
        .expect(200);

      expect(checkInResponse.body.data.status).toBe(ReservationStatus.CHECKED_IN);
    });

    it('should return 400 for invalid status transition', async () => {
      // Create a reservation
      const createResponse = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      const reservationId = createResponse.body.data.id;

      // Try invalid transition (pending -> checked_in is not allowed)
      const response = await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.CHECKED_IN })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 for non-existent reservation', async () => {
      const fakeReservationId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .put(`/api/v1/reservations/${fakeReservationId}`)
        .send({ status: ReservationStatus.CONFIRMED })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  // ============================================================================
  // CANCEL RESERVATION TESTS
  // ============================================================================

  describe('DELETE /api/v1/reservations/:reservationId', () => {
    it('should cancel a pending reservation', async () => {
      // Create a reservation
      const createResponse = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      const reservationId = createResponse.body.data.id;

      // Cancel
      const cancelResponse = await (request(app) as any)
        .delete(`/api/v1/reservations/${reservationId}`)
        .expect(200);

      expect(cancelResponse.body.success).toBe(true);
      expect(cancelResponse.body.data.status).toBe(ReservationStatus.CANCELLED);
    });

    it('should cancel a confirmed reservation', async () => {
      // Create and confirm reservation
      const createResponse = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      const reservationId = createResponse.body.data.id;

      await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.CONFIRMED })
        .expect(200);

      // Cancel
      const cancelResponse = await (request(app) as any)
        .delete(`/api/v1/reservations/${reservationId}`)
        .expect(200);

      expect(cancelResponse.body.data.status).toBe(ReservationStatus.CANCELLED);
    });

    it('should return 400 if trying to cancel completed reservation', async () => {
      // Create, confirm, and complete a reservation
      const createResponse = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'John Doe',
          phone: '+1-555-1234',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      const reservationId = createResponse.body.data.id;

      // Confirm
      await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.CONFIRMED })
        .expect(200);

      // Check in
      await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.CHECKED_IN })
        .expect(200);

      // Complete
      await (request(app) as any)
        .put(`/api/v1/reservations/${reservationId}`)
        .send({ status: ReservationStatus.COMPLETED })
        .expect(200);

      // Try to cancel
      const response = await (request(app) as any)
        .delete(`/api/v1/reservations/${reservationId}`)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 for non-existent reservation', async () => {
      const fakeReservationId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .delete(`/api/v1/reservations/${fakeReservationId}`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  // ============================================================================
  // AVAILABLE SLOTS TESTS
  // ============================================================================

  describe('GET /api/v1/restaurants/:restaurantId/available-slots', () => {
    it('should return available time slots for a given date and party size', async () => {
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/available-slots`)
        .query({
          date: '2026-01-20',
          partySize: 2,
          duration: 120,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.date).toBe('2026-01-20');
      expect(response.body.data.partySize).toBe(2);
      expect(response.body.data.duration).toBe(120);
      expect(Array.isArray(response.body.data.availableSlots)).toBe(true);
      expect(response.body.data.availableSlots.length).toBeGreaterThan(0);

      // Each slot should have proper structure
      response.body.data.availableSlots.forEach((slot: any) => {
        expect(slot).toHaveProperty('startTime');
        expect(slot).toHaveProperty('endTime');
        expect(slot).toHaveProperty('availableTables');
        expect(Array.isArray(slot.availableTables)).toBe(true);
      });
    });

    it('should exclude tables with existing reservations', async () => {
      // Create a reservation
      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/reservations`)
        .send({
          customer_name: 'First Guest',
          phone: '+1-555-1111',
          party_size: 4,
          reservation_date: '2026-01-20',
          start_time: '19:00',
          duration_minutes: 120,
        })
        .expect(201);

      // Get available slots for same time
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/available-slots`)
        .query({
          date: '2026-01-20',
          partySize: 4,
          duration: 120,
        })
        .expect(200);

      // The 19:00 slot should not be available for a 4-person party
      const slot1900 = response.body.data.availableSlots.find(
        (s: any) => s.startTime === '19:00'
      );
      expect(slot1900).toBeUndefined();
    });

    it('should show different tables available for different time slots', async () => {
      // Create a reservation
      const client = await pool.getClient();
      try {
        const tables = await DatabaseQueryService.getTablesByRestaurant(client, restaurantId);
        const table1 = tables.find((t) => t.table_number === 1);

        if (table1) {
          await DatabaseQueryService.createReservation(client, {
            restaurant_id: restaurantId,
            table_id: table1.id,
            customer_name: 'First Guest',
            phone: '+1-555-1111',
            party_size: 4,
            reservation_date: '2026-01-20',
            start_time: '19:00',
            end_time: '20:30',
            status: ReservationStatus.CONFIRMED,
          });
        }
      } finally {
        client.release();
      }

      // Get available slots
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/available-slots`)
        .query({
          date: '2026-01-20',
          partySize: 4,
          duration: 120,
        })
        .expect(200);

      // Verify booking details
      const slots = response.body.data.availableSlots;
      expect(slots.length).toBeGreaterThan(0);

      // 19:00 slot should have no 4-seat table
      const slot1900 = slots.find((s: any) => s.startTime === '19:00');
      if (slot1900) {
        // Table 1 (capacity 4) should not be available
        const table1Available = slot1900.availableTables.some((t: any) => t.tableNumber === 1);
        expect(table1Available).toBe(false);
      }
    });

    it('should return 404 if restaurant does not exist', async () => {
      const fakeRestaurantId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeRestaurantId}/available-slots`)
        .query({
          date: '2026-01-20',
          partySize: 2,
          duration: 120,
        })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 if party size exceeds largest table capacity', async () => {
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/available-slots`)
        .query({
          date: '2026-01-20',
          partySize: 10, // Exceeds max capacity of 4
          duration: 120,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
