// Restaurant Controller Tests
// Unit and integration tests for restaurant endpoints

import request from 'supertest';
import app from '../app';

describe('Restaurant API', () => {
  // ============================================================================
  // CREATE RESTAURANT TESTS
  // ============================================================================

  describe('POST /api/v1/restaurants', () => {
    it('should create a restaurant with valid data', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'The Golden Fork',
          address: '123 Main Street',
          city: 'New York',
          phone: '+1-555-0101',
          email: 'contact@goldenfork.com',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: 12,
          capacity: 80,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.name).toBe('The Golden Fork');
    });

    it('should return 400 if name is missing', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          address: '123 Main Street',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: 12,
          capacity: 80,
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details.length).toBeGreaterThan(0);
    });

    it('should return 400 if opening_time is invalid format', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Restaurant',
          opening_time: '25:00', // Invalid hour
          closing_time: '23:00',
          total_tables: 12,
          capacity: 80,
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      const timeError = response.body.details.find(
        (e: any) => e.path === 'opening_time'
      );
      expect(timeError).toBeDefined();
    });

    it('should return 400 if closing_time is before opening_time', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Restaurant',
          opening_time: '23:00',
          closing_time: '11:00', // Before opening
          total_tables: 12,
          capacity: 80,
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should return 400 if total_tables is zero or negative', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Restaurant',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: 0,
          capacity: 80,
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should return 400 if email format is invalid', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Restaurant',
          email: 'invalid-email',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: 12,
          capacity: 80,
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      const emailError = response.body.details.find(
        (e: any) => e.path === 'email'
      );
      expect(emailError).toBeDefined();
    });
  });

  // ============================================================================
  // GET RESTAURANTS TESTS
  // ============================================================================

  describe('GET /api/v1/restaurants', () => {
    it('should return all restaurants', async () => {
      const response = await (request(app) as any)
        .get('/api/v1/restaurants')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body).toHaveProperty('count');
    });
  });

  // ============================================================================
  // GET RESTAURANT DETAILS TESTS
  // ============================================================================

  describe('GET /api/v1/restaurants/:restaurantId', () => {
    it('should return 404 for non-existent restaurant', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655440000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeId}`)
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });

    it('should return 400 for invalid restaurant ID format', async () => {
      const response = await (request(app) as any)
        .get('/api/v1/restaurants/invalid-id')
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });
  });

  // ============================================================================
  // ADD TABLE TESTS
  // ============================================================================

  describe('POST /api/v1/restaurants/:restaurantId/tables', () => {
    let restaurantId: string;

    beforeAll(async () => {
      // Create a test restaurant
      const createResponse = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Test Restaurant',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: 12,
          capacity: 80,
        });

      restaurantId = createResponse.body.data.id;
    });

    it('should add a table with valid data', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({
          table_number: 1,
          capacity: 4,
          location: 'Window',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.table_number).toBe(1);
      expect(response.body.data.capacity).toBe(4);
    });

    it('should return 400 if capacity exceeds max (20)', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({
          table_number: 2,
          capacity: 25, // Exceeds max
          location: 'Center',
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      const capacityError = response.body.details.find(
        (e: any) => e.path === 'capacity'
      );
      expect(capacityError).toBeDefined();
    });

    it('should return 400 if table_number is zero or negative', async () => {
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({
          table_number: 0,
          capacity: 4,
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should return 400 if duplicate table_number for same restaurant', async () => {
      // First table
      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({
          table_number: 5,
          capacity: 4,
        });

      // Duplicate table number
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({
          table_number: 5, // Same number
          capacity: 4,
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toContain(
        'Table number already exists for this restaurant'
      );
    });

    it('should return 404 for non-existent restaurant', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655440000';
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${fakeId}/tables`)
        .send({
          table_number: 1,
          capacity: 4,
        })
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  // ============================================================================
  // GET AVAILABLE TABLES TESTS
  // ============================================================================

  describe('GET /api/v1/restaurants/:restaurantId/tables/available', () => {
    let restaurantId: string;

    beforeAll(async () => {
      // Create a test restaurant with tables
      const createResponse = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Test Restaurant 2',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: 5,
          capacity: 30,
        });

      restaurantId = createResponse.body.data.id;

      // Add tables
      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({ table_number: 1, capacity: 2 });

      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({ table_number: 2, capacity: 4 });

      await (request(app) as any)
        .post(`/api/v1/restaurants/${restaurantId}/tables`)
        .send({ table_number: 3, capacity: 6 });
    });

    it('should return all available tables', async () => {
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/tables/available`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.count).toBeGreaterThan(0);
    });

    it('should filter tables by capacity', async () => {
      const response = await (request(app) as any)
        .get(
          `/api/v1/restaurants/${restaurantId}/tables/available?capacity=4`
        )
        .expect(200);

      expect(response.body.success).toBe(true);
      // All returned tables should have capacity >= 4
      response.body.data.forEach((table: any) => {
        expect(table.capacity).toBeGreaterThanOrEqual(4);
      });
    });

    it('should return 400 for invalid capacity query parameter', async () => {
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/tables/available?capacity=25`)
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should return 404 for non-existent restaurant', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655440000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeId}/tables/available`)
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  // ============================================================================
  // GET STATISTICS TESTS
  // ============================================================================

  describe('GET /api/v1/restaurants/:restaurantId/stats', () => {
    let restaurantId: string;

    beforeAll(async () => {
      const createResponse = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Test Restaurant 3',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: 10,
          capacity: 60,
        });

      restaurantId = createResponse.body.data.id;
    });

    it('should return restaurant statistics', async () => {
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${restaurantId}/stats`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.stats).toHaveProperty('totalReservations');
      expect(response.body.data.stats).toHaveProperty('pendingReservations');
      expect(response.body.data.stats).toHaveProperty('confirmedReservations');
      expect(response.body.data.stats).toHaveProperty('totalTables');
      expect(response.body.data.stats).toHaveProperty('availableTables');
    });

    it('should return 404 for non-existent restaurant', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655440000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeId}/stats`)
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  // ============================================================================
  // ERROR HANDLING TESTS
  // ============================================================================

  describe('Error Handling', () => {
    it('should return 404 for non-existent route', async () => {
      const response = await (request(app) as any)
        .get('/api/v1/non-existent-route')
        .expect(404);

      expect(response.body.error).toBe('Route not found');
    });
  });
});
