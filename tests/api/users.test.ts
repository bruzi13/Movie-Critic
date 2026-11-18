import { Types } from 'mongoose';
import { type Session, TestApp } from '../support/TestApp';

describe('Users API', () => {
  const app = new TestApp();
  let admin: Session;
  let neo: Session;

  beforeEach(async () => {
    admin = await app.signUp('morpheus', 'admin');
    neo = await app.signUp('neo');
  });

  describe('GET /api/v1/users', () => {
    it('returns a paginated list for an admin', async () => {
      const response = await app.http
        .get('/api/v1/users?page=1&limit=1')
        .set('Authorization', admin.authorization);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        data: [expect.objectContaining({ id: neo.user.id })],
        meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
      });
    });

    it('rejects invalid pagination', async () => {
      const response = await app.http
        .get('/api/v1/users?limit=500')
        .set('Authorization', admin.authorization);

      expect(response.status).toBe(400);
    });

    it('forbids a regular user', async () => {
      const response = await app.http.get('/api/v1/users').set('Authorization', neo.authorization);

      expect(response.status).toBe(403);
    });

    it('requires authentication', async () => {
      const response = await app.http.get('/api/v1/users');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/users/:id', () => {
    it('lets a user read their own profile', async () => {
      const response = await app.http
        .get(`/api/v1/users/${neo.user.id}`)
        .set('Authorization', neo.authorization);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: neo.user });
    });

    it("forbids a user from reading another user's profile", async () => {
      const response = await app.http
        .get(`/api/v1/users/${admin.user.id}`)
        .set('Authorization', neo.authorization);

      expect(response.status).toBe(403);
    });

    it('rejects a malformed id', async () => {
      const response = await app.http.get('/api/v1/users/123').set('Authorization', admin.authorization);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: { details: [{ path: 'id', message: 'Must be a valid id' }] },
      });
    });

    it('returns 404 for an unknown user', async () => {
      const response = await app.http
        .get(`/api/v1/users/${new Types.ObjectId().toString()}`)
        .set('Authorization', admin.authorization);

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/users/:id/role', () => {
    it('promotes a user, effective immediately for their existing token', async () => {
      const response = await app.http
        .patch(`/api/v1/users/${neo.user.id}/role`)
        .set('Authorization', admin.authorization)
        .send({ role: 'admin' });
      const asPromoted = await app.http.get('/api/v1/users').set('Authorization', neo.authorization);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ data: { id: neo.user.id, role: 'admin' } });
      expect(asPromoted.status).toBe(200);
    });

    it('rejects an unknown role', async () => {
      const response = await app.http
        .patch(`/api/v1/users/${neo.user.id}/role`)
        .set('Authorization', admin.authorization)
        .send({ role: 'superuser' });

      expect(response.status).toBe(400);
    });

    it('forbids an admin from changing their own role', async () => {
      const response = await app.http
        .patch(`/api/v1/users/${admin.user.id}/role`)
        .set('Authorization', admin.authorization)
        .send({ role: 'user' });

      expect(response.status).toBe(403);
    });

    it('forbids a regular user', async () => {
      const response = await app.http
        .patch(`/api/v1/users/${neo.user.id}/role`)
        .set('Authorization', neo.authorization)
        .send({ role: 'admin' });

      expect(response.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/users/:id', () => {
    it('deletes a user and invalidates their token', async () => {
      const response = await app.http
        .delete(`/api/v1/users/${neo.user.id}`)
        .set('Authorization', admin.authorization);
      const asDeleted = await app.http.get('/api/v1/auth/me').set('Authorization', neo.authorization);

      expect(response.status).toBe(204);
      expect(asDeleted.status).toBe(401);
    });

    it('forbids an admin from deleting themselves', async () => {
      const response = await app.http
        .delete(`/api/v1/users/${admin.user.id}`)
        .set('Authorization', admin.authorization);

      expect(response.status).toBe(403);
    });

    it('forbids a regular user', async () => {
      const response = await app.http
        .delete(`/api/v1/users/${admin.user.id}`)
        .set('Authorization', neo.authorization);

      expect(response.status).toBe(403);
    });
  });
});
