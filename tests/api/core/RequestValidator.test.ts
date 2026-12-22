import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { ErrorHandler } from '../../../src/core/middlewares/ErrorHandler';
import { RequestValidator } from '../../../src/core/middlewares/RequestValidator';

const app = express()
  .use(express.json())
  .post(
    '/items/:id',
    new RequestValidator({
      params: z.object({ id: z.string().length(3) }),
      query: z.object({ page: z.coerce.number().int().positive().default(1) }),
      body: z.object({ name: z.string().trim().min(1) }),
    }).handle,
    (req, res) => {
      res.json({ params: req.params, query: req.query, body: req.body as unknown });
    },
  )
  .use(new ErrorHandler({ info: jest.fn(), error: jest.fn() }).handle);

describe('RequestValidator', () => {
  it('replaces params, query and body with their parsed values', async () => {
    const response = await request(app)
      .post('/items/abc?page=2&extra=1')
      .send({ name: '  Dune  ', role: 'admin' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ params: { id: 'abc' }, query: { page: 2 }, body: { name: 'Dune' } });
  });

  it('applies schema defaults', async () => {
    const response = await request(app).post('/items/abc').send({ name: 'Dune' });

    expect(response.body).toMatchObject({ query: { page: 1 } });
  });

  it('reports every invalid field across all request parts', async () => {
    const response = await request(app).post('/items/abcd?page=-1').send({ name: '' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        details: [
          { path: 'id', message: expect.any(String) },
          { path: 'page', message: expect.any(String) },
          { path: 'name', message: expect.any(String) },
        ],
      },
    });
  });

  it('rejects a missing body', async () => {
    const response = await request(app).post('/items/abc');

    expect(response.status).toBe(400);
  });
});
