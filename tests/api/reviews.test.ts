import { Types } from 'mongoose';
import type { Movie } from '../../src/modules/movies/Movie';
import { type Session, TestApp } from '../support/TestApp';

interface ReviewBody {
  readonly id: string;
  readonly author: string;
  readonly rating: number;
  readonly text: string | null;
}

const unknownId = new Types.ObjectId().toString();

describe('Reviews API', () => {
  const app = new TestApp();
  let admin: Session;
  let neo: Session;
  let trinity: Session;
  let matrix: Movie;

  beforeEach(async () => {
    admin = await app.signUp('morpheus', 'admin');
    neo = await app.signUp('neo');
    trinity = await app.signUp('trinity');
    const response = await app.http
      .post('/api/v1/movies')
      .set('Authorization', admin.authorization)
      .send({ title: 'The Matrix', releaseYear: 1999, genres: ['SciFi'], director: 'Lana Wachowski' });
    matrix = (response.body as { data: Movie }).data;
  });

  const write = async (session: Session, body: object, movieId = matrix.id) =>
    app.http.post(`/api/v1/movies/${movieId}/reviews`).set('Authorization', session.authorization).send(body);

  const review = async (session: Session, rating = 8, text?: string): Promise<ReviewBody> =>
    ((await write(session, { rating, text })).body as { data: ReviewBody }).data;

  const movieRating = async () => {
    const { averageRating, reviewCount } = (
      (await app.http.get(`/api/v1/movies/${matrix.id}`)).body as { data: Movie }
    ).data;
    return { averageRating, reviewCount };
  };

  describe('POST /api/v1/movies/:movieId/reviews', () => {
    it("creates a review showing only the author's name", async () => {
      const response = await write(neo, { rating: 8, text: '  Mind-bending  ' });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        data: {
          id: expect.any(String),
          movieId: matrix.id,
          author: 'neo',
          rating: 8,
          text: 'Mind-bending',
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      });
      expect(JSON.stringify(response.body)).not.toContain(neo.user.id);
    });

    it('accepts a rating without text', async () => {
      const response = await write(neo, { rating: 8, text: '   ' });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ data: { text: null } });
    });

    it('updates the rating and review count of the movie', async () => {
      await review(neo, 7);
      await review(trinity, 8);
      await review(admin, 8);

      await expect(movieRating()).resolves.toEqual({ averageRating: 7.7, reviewCount: 3 });
    });

    it.each([{ rating: 0 }, { rating: 11 }, { rating: 7.5 }, {}, { rating: 8, text: 'x'.repeat(2001) }])(
      'rejects an invalid review %j',
      async (body) => {
        const response = await write(neo, body);

        expect(response.status).toBe(400);
      },
    );

    it('allows one review per user per movie', async () => {
      await review(neo);

      const response = await write(neo, { rating: 3 });

      expect(response.status).toBe(409);
      await expect(movieRating()).resolves.toEqual({ averageRating: 8, reviewCount: 1 });
    });

    it('returns 404 for an unknown movie', async () => {
      const response = await write(neo, { rating: 8 }, unknownId);

      expect(response.status).toBe(404);
    });

    it('requires authentication', async () => {
      const response = await app.http.post(`/api/v1/movies/${matrix.id}/reviews`).send({ rating: 8 });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/movies/:movieId/reviews', () => {
    it('is public, paginated and sortable by rating', async () => {
      await review(neo, 6);
      await review(trinity, 9);

      const response = await app.http.get(`/api/v1/movies/${matrix.id}/reviews?sort=rating&limit=1`);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        data: [{ author: 'trinity', rating: 9 }],
        meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
      });
    });

    it('returns 404 for an unknown movie', async () => {
      const response = await app.http.get(`/api/v1/movies/${unknownId}/reviews`);

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/v1/reviews/:id', () => {
    it('is public', async () => {
      const created = await review(neo);

      const response = await app.http.get(`/api/v1/reviews/${created.id}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: created });
    });

    it('returns 404 for an unknown review', async () => {
      const response = await app.http.get(`/api/v1/reviews/${unknownId}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/reviews/:id', () => {
    let created: ReviewBody;

    beforeEach(async () => {
      created = await review(neo, 8, 'Mind-bending');
    });

    const patch = (session: Session, body: object) =>
      app.http.patch(`/api/v1/reviews/${created.id}`).set('Authorization', session.authorization).send(body);

    it('lets the author change the rating and recalculates the movie rating', async () => {
      const response = await patch(neo, { rating: 5 });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ data: { rating: 5, text: 'Mind-bending' } });
      await expect(movieRating()).resolves.toEqual({ averageRating: 5, reviewCount: 1 });
    });

    it.each(['', null])('removes the text when it is sent as %j', async (text) => {
      const response = await patch(neo, { text });

      expect(response.body).toMatchObject({ data: { rating: 8, text: null } });
    });

    it('lets an admin edit any review', async () => {
      const response = await patch(admin, { rating: 1 });

      expect(response.status).toBe(200);
    });

    it('forbids another user', async () => {
      const response = await patch(trinity, { rating: 1 });

      expect(response.status).toBe(403);
    });

    it('rejects an empty change', async () => {
      const response = await patch(neo, {});

      expect(response.status).toBe(400);
    });
  });

  describe('DELETE /api/v1/reviews/:id', () => {
    let created: ReviewBody;

    beforeEach(async () => {
      created = await review(neo);
    });

    const remove = (session: Session) =>
      app.http.delete(`/api/v1/reviews/${created.id}`).set('Authorization', session.authorization);

    it('lets the author delete it and clears the movie rating', async () => {
      const response = await remove(neo);

      expect(response.status).toBe(204);
      expect((await app.http.get(`/api/v1/reviews/${created.id}`)).status).toBe(404);
      await expect(movieRating()).resolves.toEqual({ averageRating: null, reviewCount: 0 });
    });

    it('lets an admin delete any review', async () => {
      const response = await remove(admin);

      expect(response.status).toBe(204);
    });

    it('forbids another user', async () => {
      const response = await remove(trinity);

      expect(response.status).toBe(403);
    });

    it('requires authentication', async () => {
      const response = await app.http.delete(`/api/v1/reviews/${created.id}`);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/users/:userId/reviews', () => {
    it("is public and lists the user's reviews", async () => {
      await review(neo);
      await review(trinity);

      const response = await app.http.get(`/api/v1/users/${neo.user.id}/reviews`);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ data: [{ author: 'neo' }], meta: { total: 1 } });
    });

    it('returns 404 for an unknown user', async () => {
      const response = await app.http.get(`/api/v1/users/${unknownId}/reviews`);

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/v1/movies/top', () => {
    const top = (query = '') => app.http.get(`/api/v1/movies/top${query}`);

    it('is public and lists only movies with at least 3 reviews by default', async () => {
      await review(neo, 7);
      await review(trinity, 8);
      const before = await top();
      await review(admin, 8);
      const after = await top();

      expect(before.status).toBe(200);
      expect(before.body).toEqual({ data: [] });
      expect(after.body).toMatchObject({
        data: [{ title: 'The Matrix', averageRating: 7.7, reviewCount: 3 }],
      });
    });

    it('accepts a custom minimum of reviews', async () => {
      await review(neo);

      expect((await top('?minReviews=1&limit=5')).body).toMatchObject({ data: [{ id: matrix.id }] });
    });

    it.each(['limit=0', 'limit=101', 'minReviews=0', 'minReviews=abc'])(
      'rejects an invalid query: %s',
      async (query) => {
        expect((await top(`?${query}`)).status).toBe(400);
      },
    );
  });

  it('deletes the reviews of a deleted user and updates the movie rating', async () => {
    const { id } = await review(neo, 2);
    await review(trinity, 9);

    const response = await app.http
      .delete(`/api/v1/users/${neo.user.id}`)
      .set('Authorization', admin.authorization);

    expect(response.status).toBe(204);
    expect((await app.http.get(`/api/v1/reviews/${id}`)).status).toBe(404);
    await expect(movieRating()).resolves.toEqual({ averageRating: 9, reviewCount: 1 });
  });

  it('keeps the movies of a deleted admin without a creator', async () => {
    const smith = await app.signUp('smith', 'admin');

    const response = await app.http
      .delete(`/api/v1/users/${admin.user.id}`)
      .set('Authorization', smith.authorization);
    const movie = await app.http.get(`/api/v1/movies/${matrix.id}`);

    expect(response.status).toBe(204);
    expect(movie.body).toMatchObject({ data: { title: 'The Matrix', createdBy: null } });
  });

  it('deletes the reviews of a deleted movie', async () => {
    const { id } = await review(neo);

    const response = await app.http
      .delete(`/api/v1/movies/${matrix.id}`)
      .set('Authorization', admin.authorization);

    expect(response.status).toBe(204);
    expect((await app.http.get(`/api/v1/reviews/${id}`)).status).toBe(404);
  });
});
