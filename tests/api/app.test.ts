import { Router } from 'express';
import request from 'supertest';
import { App } from '../../src/app';
import { NotFoundError, ValidationError } from '../../src/core/errors/AppError';
import { ErrorHandler } from '../../src/core/middlewares/ErrorHandler';
import { HealthModule } from '../../src/modules/health/HealthModule';

const failingModule = {
  path: '/failing',
  docs: [],
  router: Router()
    .get('/not-found', () => {
      throw new NotFoundError('Movie');
    })
    .get('/invalid', () => {
      throw new ValidationError([{ path: 'rating', message: 'Must be between 1 and 10' }]);
    })
    .get('/unexpected', async () => Promise.reject(new Error('database password leaked'))),
};

const createApp = (healthy = true) => {
  const logger = { info: jest.fn(), error: jest.fn() };
  const health = new HealthModule({ isHealthy: () => healthy });
  const { handler } = new App([health, failingModule], new ErrorHandler(logger));
  return { handler, logger };
};

describe('App', () => {
  describe('GET /api/v1/health', () => {
    it('returns 200 when dependencies are healthy', async () => {
      const response = await request(createApp().handler).get('/api/v1/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: { status: 'ok' } });
    });

    it('returns 503 when a dependency is unhealthy', async () => {
      const response = await request(createApp(false).handler).get('/api/v1/health');

      expect(response.status).toBe(503);
      expect(response.body).toEqual({ data: { status: 'unavailable' } });
    });
  });

  it('applies security headers', async () => {
    const response = await request(createApp().handler).get('/api/v1/health');

    expect(response.headers).toHaveProperty('x-content-type-options', 'nosniff');
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });

  it('returns 404 for unknown routes', async () => {
    const response = await request(createApp().handler).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route GET /api/v1/unknown not found' },
    });
  });

  it('maps application errors to their status and code', async () => {
    const response = await request(createApp().handler).get('/api/v1/failing/not-found');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Movie not found' } });
  });

  it('includes validation details', async () => {
    const response = await request(createApp().handler).get('/api/v1/failing/invalid');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: [{ path: 'rating', message: 'Must be between 1 and 10' }],
      },
    });
  });

  it('hides unexpected errors behind a generic 500 and logs them', async () => {
    const { handler, logger } = createApp();

    const response = await request(handler).get('/api/v1/failing/unexpected');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
    expect(logger.error).toHaveBeenCalledWith('Unhandled error', expect.any(Error));
  });

  it('rejects malformed JSON bodies', async () => {
    const response = await request(createApp().handler)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"title":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: { code: 'BAD_REQUEST', message: 'Malformed JSON body' } });
  });

  it('rejects bodies larger than 100kb', async () => {
    const response = await request(createApp().handler)
      .post('/api/v1/health')
      .send({ text: 'x'.repeat(101 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body).toMatchObject({ error: { code: 'PAYLOAD_TOO_LARGE' } });
  });
});
