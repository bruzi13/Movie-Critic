import { TestApp } from '../support/TestApp';

const registration = { username: 'neo', email: 'Neo@Matrix.io', password: 'Password1' };

describe('Auth API', () => {
  const app = new TestApp();

  describe('POST /api/v1/auth/register', () => {
    it('creates a user, ignores a requested role and returns a token', async () => {
      const response = await app.http.post('/api/v1/auth/register').send({ ...registration, role: 'admin' });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        data: {
          user: {
            id: expect.any(String),
            username: 'neo',
            email: 'neo@matrix.io',
            role: 'user',
            createdAt: expect.any(String),
          },
          token: expect.any(String),
        },
      });
    });

    it.each([
      ['username', { ...registration, username: 'n!' }],
      ['email', { ...registration, email: 'not-an-email' }],
      ['password', { ...registration, password: 'short1' }],
      ['password', { ...registration, password: 'NoDigitsHere' }],
      ['password', { ...registration, password: '12345678' }],
    ])('rejects an invalid %s', async (field, body) => {
      const response = await app.http.post('/api/v1/auth/register').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: {
          code: 'VALIDATION_ERROR',
          details: expect.arrayContaining([expect.objectContaining({ path: field })]),
        },
      });
    });

    it('rejects a duplicate email', async () => {
      await app.http.post('/api/v1/auth/register').send(registration);

      const response = await app.http
        .post('/api/v1/auth/register')
        .send({ ...registration, username: 'trinity' });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: { code: 'CONFLICT', message: 'Email is already registered' } });
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeEach(() => app.http.post('/api/v1/auth/register').send(registration));

    it('returns the user and a token for valid credentials', async () => {
      const response = await app.http
        .post('/api/v1/auth/login')
        .send({ email: 'NEO@matrix.io', password: 'Password1' });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ data: { user: { username: 'neo' }, token: expect.any(String) } });
    });

    it.each([
      ['a wrong password', { email: 'neo@matrix.io', password: 'Password2' }],
      ['an unknown email', { email: 'nobody@matrix.io', password: 'Password1' }],
    ])('returns the same 401 for %s', async (_case, credentials) => {
      const response = await app.http.post('/api/v1/auth/login').send(credentials);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } });
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('returns the authenticated user', async () => {
      const { user, authorization } = await app.signUp('neo');

      const response = await app.http.get('/api/v1/auth/me').set('Authorization', authorization);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ data: { id: user.id, username: 'neo' } });
    });

    it('requires a token', async () => {
      const response = await app.http.get('/api/v1/auth/me');

      expect(response.status).toBe(401);
    });
  });
});

describe('Auth API rate limiting', () => {
  const app = new TestApp({ AUTH_RATE_LIMIT: '2' });

  it('rejects requests beyond the limit', async () => {
    const login = () => app.http.post('/api/v1/auth/login').send({ email: 'a@b.io', password: 'x' });
    await login();
    await login();

    const response = await login();

    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ error: { code: 'TOO_MANY_REQUESTS' } });
    expect(response.headers).toHaveProperty('ratelimit-policy');
  });
});
