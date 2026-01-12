// Example test file
// This demonstrates how to structure tests using Jest and Supertest

import request from 'supertest';
import app from '../app';

describe('Health Check Endpoint', () => {
  it('should return OK status', async () => {
    const response = await (request(app) as any)
      .get('/health')
      .expect(200);

    expect(response.body).toEqual({
      status: 'OK',
      message: 'Server is healthy',
    });
  });
});
