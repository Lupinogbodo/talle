// Restaurant Controller API Tests
// Tests for restaurant endpoints using supertest

import request from 'supertest';
import app from '../app';

describe('Restaurant Controller - API Tests', () => {
  describe('POST /api/v1/restaurants', () => {
    it('should return 400 for missing required fields', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Test Restaurant',
          // Missing required fields: opening_time, closing_time, total_tables, capacity
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for invalid time format', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Test Restaurant',
          address: '123 Main St',
          city: 'Test City',
          phone: '+1-555-0100',
          email: 'test@restaurant.com',
          opening_time: '25:00', // Invalid time
          closing_time: '23:00',
          total_tables: 5,
          capacity: 50,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for invalid capacity', async () => {
      const response = await (request(app) as any)
        .post('/api/v1/restaurants')
        .send({
          name: 'Test Restaurant',
          opening_time: '11:00',
          closing_time: '23:00',
          total_tables: -5, // Invalid
          capacity: 50,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/restaurants', () => {
    it('should return restaurants list with success flag', async () => {
      const response = await (request(app) as any)
        .get('/api/v1/restaurants')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('GET /api/v1/restaurants/:restaurantId', () => {
    it('should return 404 for non-existent restaurant', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeId}`)
        .expect(404);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/v1/restaurants/:restaurantId/tables', () => {
    it('should return 404 if restaurant does not exist', async () => {
      const fakeRestaurantId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${fakeRestaurantId}/tables`)
        .send({
          table_number: 1,
          capacity: 4,
          location: 'Window',
        })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 for missing required fields', async () => {
      const fakeRestaurantId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .post(`/api/v1/restaurants/${fakeRestaurantId}/tables`)
        .send({
          // Missing table_number, capacity
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/restaurants/:restaurantId/tables/available', () => {
    it('should return 404 if restaurant does not exist', async () => {
      const fakeRestaurantId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeRestaurantId}/tables/available`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /api/v1/restaurants/:restaurantId/stats', () => {
    it('should return 404 if restaurant does not exist', async () => {
      const fakeRestaurantId = '00000000-0000-0000-0000-000000000000';
      const response = await (request(app) as any)
        .get(`/api/v1/restaurants/${fakeRestaurantId}/stats`)
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });
});
