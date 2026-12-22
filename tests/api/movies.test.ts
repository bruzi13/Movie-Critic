import { Types } from 'mongoose';
import type { Movie } from '../../src/modules/movies/Movie';
import { type Session, TestApp } from '../support/TestApp';

const matrix = {
  title: 'The Matrix',
  releaseYear: 1999,
  genres: ['SciFi', 'Action'],
  director: 'Lana Wachowski',
  cast: ['Keanu Reeves'],
  description: 'A hacker learns the truth about reality.',
};
const unknownId = new Types.ObjectId().toString();

describe('Movies API', () => {
  const app = new TestApp();
  let admin: Session;
  let neo: Session;

  beforeEach(async () => {
    admin = await app.signUp('morpheus', 'admin');
    neo = await app.signUp('neo');
  });

  const addMovie = async (movie: object = matrix): Promise<Movie> => {
    const response = await app.http
      .post('/api/v1/movies')
      .set('Authorization', admin.authorization)
      .send(movie);
    return (response.body as { data: Movie }).data;
  };

  describe('POST /api/v1/movies', () => {
    it('lets an admin add a movie', async () => {
      const response = await app.http
        .post('/api/v1/movies')
        .set('Authorization', admin.authorization)
        .send({ ...matrix, title: '  The Matrix  ', cast: undefined, description: undefined });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        data: {
          ...matrix,
          cast: [],
          description: '',
          id: expect.any(String),
          createdBy: 'morpheus',
          averageRating: null,
          reviewCount: 0,
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      });
      expect(JSON.stringify(response.body)).not.toContain(admin.user.id);
    });

    it('rejects invalid fields with details', async () => {
      const response = await app.http
        .post('/api/v1/movies')
        .set('Authorization', admin.authorization)
        .send({ ...matrix, releaseYear: 1800, genres: [] });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: {
          code: 'VALIDATION_ERROR',
          details: [
            { path: 'releaseYear', message: expect.any(String) },
            { path: 'genres', message: expect.any(String) },
          ],
        },
      });
    });

    it('rejects a release year more than 5 years ahead', async () => {
      const response = await app.http
        .post('/api/v1/movies')
        .set('Authorization', admin.authorization)
        .send({ ...matrix, releaseYear: new Date().getFullYear() + 6 });

      expect(response.status).toBe(400);
    });

    it('rejects a duplicate title and year', async () => {
      await addMovie();

      const response = await app.http
        .post('/api/v1/movies')
        .set('Authorization', admin.authorization)
        .send({ ...matrix, title: 'THE MATRIX' });

      expect(response.status).toBe(409);
    });

    it('forbids a regular user', async () => {
      const response = await app.http
        .post('/api/v1/movies')
        .set('Authorization', neo.authorization)
        .send(matrix);

      expect(response.status).toBe(403);
    });

    it('requires authentication', async () => {
      const response = await app.http.post('/api/v1/movies').send(matrix);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/movies', () => {
    beforeEach(async () => {
      await addMovie();
      await addMovie({ ...matrix, title: 'Inception', releaseYear: 2010, director: 'Christopher Nolan' });
    });

    it('is public and paginated', async () => {
      const response = await app.http.get('/api/v1/movies?limit=1');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        data: [expect.objectContaining({ title: 'Inception' })],
        meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
      });
    });

    it('searches, filters and sorts', async () => {
      const response = await app.http.get('/api/v1/movies?search=matr&genre=SciFi&sort=year&order=asc');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ data: [{ title: 'The Matrix' }], meta: { total: 1 } });
    });

    it.each(['genre=Opera', 'sort=popularity', 'minRating=11', 'limit=500', 'year=abc'])(
      'rejects an invalid query: %s',
      async (query) => {
        const response = await app.http.get(`/api/v1/movies?${query}`);

        expect(response.status).toBe(400);
      },
    );
  });

  describe('GET /api/v1/movies/:id', () => {
    it('returns the movie details with its rating and review count', async () => {
      const movie = await addMovie();

      const response = await app.http.get(`/api/v1/movies/${movie.id}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: movie });
      expect(movie).toMatchObject({ averageRating: null, reviewCount: 0 });
    });

    it('rejects a malformed id', async () => {
      const response = await app.http.get('/api/v1/movies/123');

      expect(response.status).toBe(400);
    });

    it('returns 404 for an unknown movie', async () => {
      const response = await app.http.get(`/api/v1/movies/${unknownId}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/movies/:id', () => {
    let movie: Movie;

    beforeEach(async () => {
      movie = await addMovie();
    });

    it('lets an admin edit some fields', async () => {
      const response = await app.http
        .patch(`/api/v1/movies/${movie.id}`)
        .set('Authorization', admin.authorization)
        .send({ director: 'The Wachowskis', cast: ['Keanu Reeves', 'Laurence Fishburne'] });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        data: {
          ...movie,
          director: 'The Wachowskis',
          cast: ['Keanu Reeves', 'Laurence Fishburne'],
          updatedAt: expect.any(String),
        },
      });
    });

    it('rejects an empty change', async () => {
      const response = await app.http
        .patch(`/api/v1/movies/${movie.id}`)
        .set('Authorization', admin.authorization)
        .send({});

      expect(response.status).toBe(400);
    });

    it('rejects a change that duplicates another movie', async () => {
      const inception = await addMovie({ ...matrix, title: 'Inception' });

      const response = await app.http
        .patch(`/api/v1/movies/${inception.id}`)
        .set('Authorization', admin.authorization)
        .send({ title: 'The Matrix' });

      expect(response.status).toBe(409);
    });

    it('returns 404 for an unknown movie', async () => {
      const response = await app.http
        .patch(`/api/v1/movies/${unknownId}`)
        .set('Authorization', admin.authorization)
        .send({ title: 'Ghost' });

      expect(response.status).toBe(404);
    });

    it('forbids a regular user', async () => {
      const response = await app.http
        .patch(`/api/v1/movies/${movie.id}`)
        .set('Authorization', neo.authorization)
        .send({ title: 'Ghost' });

      expect(response.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/movies/:id', () => {
    let movie: Movie;

    beforeEach(async () => {
      movie = await addMovie();
    });

    it('lets an admin delete a movie', async () => {
      const response = await app.http
        .delete(`/api/v1/movies/${movie.id}`)
        .set('Authorization', admin.authorization);
      const afterwards = await app.http.get(`/api/v1/movies/${movie.id}`);

      expect(response.status).toBe(204);
      expect(afterwards.status).toBe(404);
    });

    it('returns 404 for an unknown movie', async () => {
      const response = await app.http
        .delete(`/api/v1/movies/${unknownId}`)
        .set('Authorization', admin.authorization);

      expect(response.status).toBe(404);
    });

    it('forbids a regular user', async () => {
      const response = await app.http
        .delete(`/api/v1/movies/${movie.id}`)
        .set('Authorization', neo.authorization);

      expect(response.status).toBe(403);
    });

    it('requires authentication', async () => {
      const response = await app.http.delete(`/api/v1/movies/${movie.id}`);

      expect(response.status).toBe(401);
    });
  });
});
