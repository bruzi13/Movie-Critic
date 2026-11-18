import express from 'express';
import request from 'supertest';
import { Authenticator } from '../../../src/core/middlewares/Authenticator';
import { ErrorHandler } from '../../../src/core/middlewares/ErrorHandler';
import { JwtTokenService } from '../../../src/core/security/TokenService';
import type { User } from '../../../src/modules/users/User';
import { InMemoryUserRepository } from '../../support/fakes/InMemoryUserRepository';

describe('Authenticator', () => {
  const tokens = new JwtTokenService('s'.repeat(32), 60);
  const users = new InMemoryUserRepository();
  const authenticator = new Authenticator(tokens, users);
  const app = express()
    .get('/me', authenticator.authenticate, (req, res) => {
      res.json(req.user);
    })
    .get('/admin', authenticator.authenticate, authenticator.authorize('admin'), (_req, res) => {
      res.sendStatus(204);
    })
    .get('/unauthenticated-admin', authenticator.authorize('admin'), (_req, res) => {
      res.sendStatus(204);
    })
    .use(new ErrorHandler({ info: jest.fn(), error: jest.fn() }).handle);

  let user: User;
  let admin: User;

  beforeAll(async () => {
    user = await users.seed('neo');
    admin = await users.seed('morpheus', 'admin');
  });

  const bearer = (account: User) => `Bearer ${tokens.sign(account.id)}`;

  it('attaches the authenticated user to the request', async () => {
    const response = await request(app).get('/me').set('Authorization', bearer(user));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: user.id, role: 'user' });
  });

  it.each([
    ['no authorization header', undefined],
    ['a non bearer scheme', 'Basic abc'],
    ['an empty bearer token', 'Bearer '],
    ['an invalid token', 'Bearer not-a-token'],
  ])('rejects a request with %s', async (_case, header) => {
    const response = await request(app)
      .get('/me')
      .set(header ? { Authorization: header } : {});

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('rejects a valid token of a user that no longer exists', async () => {
    const ghost = await users.seed('ghost');
    const authorization = bearer(ghost);
    await users.delete(ghost.id);

    const response = await request(app).get('/me').set('Authorization', authorization);

    expect(response.status).toBe(401);
  });

  it('allows a user with a permitted role', async () => {
    const response = await request(app).get('/admin').set('Authorization', bearer(admin));

    expect(response.status).toBe(204);
  });

  it('forbids a user without a permitted role', async () => {
    const response = await request(app).get('/admin').set('Authorization', bearer(user));

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('requires authentication before authorization', async () => {
    const response = await request(app).get('/unauthenticated-admin');

    expect(response.status).toBe(401);
  });
});
