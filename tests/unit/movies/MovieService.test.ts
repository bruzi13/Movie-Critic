import { Types } from 'mongoose';
import { NotFoundError } from '../../../src/core/errors/AppError';
import type { Movie } from '../../../src/modules/movies/Movie';
import { createMovieSchema, movieSearchSchema } from '../../../src/modules/movies/movie.schemas';
import { MovieService } from '../../../src/modules/movies/MovieService';
import type { User } from '../../../src/modules/users/User';
import { FakeTransactionRunner } from '../../support/fakes/FakeTransactionRunner';
import { InMemoryMovieRepository } from '../../support/fakes/InMemoryMovieRepository';
import { InMemoryReviewRepository } from '../../support/fakes/InMemoryReviewRepository';
import { InMemoryUserRepository } from '../../support/fakes/InMemoryUserRepository';

const unknownId = new Types.ObjectId().toString();
const input = createMovieSchema.parse({
  title: 'The Matrix',
  releaseYear: 1999,
  genres: ['SciFi'],
  director: 'Lana Wachowski',
});

describe('MovieService', () => {
  let movies: InMemoryMovieRepository;
  let reviews: InMemoryReviewRepository;
  let transactions: FakeTransactionRunner;
  let service: MovieService;
  let admin: User;

  beforeEach(async () => {
    const users = new InMemoryUserRepository();
    admin = await users.seed('morpheus', 'admin');
    movies = new InMemoryMovieRepository(users);
    reviews = new InMemoryReviewRepository(users);
    transactions = new FakeTransactionRunner();
    service = new MovieService(movies, reviews, transactions);
  });

  it('credits the admin who created a movie by name', async () => {
    const created = await service.create(admin, input);

    expect(created).toMatchObject({ ...input, createdBy: 'morpheus', averageRating: null, reviewCount: 0 });
  });

  it('passes the search query to the repository', async () => {
    const query = movieSearchSchema.parse({ search: 'matrix', sort: 'rating' });

    await service.search(query);

    expect(movies.search).toHaveBeenCalledWith(query);
  });

  it('passes the top rated query to the repository', async () => {
    const query = { limit: 5, minReviews: 2 };

    await service.topRated(query);

    expect(movies.topRated).toHaveBeenCalledWith(query);
  });

  describe('with an existing movie', () => {
    let matrix: Movie;

    beforeEach(async () => {
      matrix = await service.create(admin, input);
    });

    it('gets a movie by id', async () => {
      await expect(service.getById(matrix.id)).resolves.toEqual(matrix);
    });

    it('updates a movie', async () => {
      await expect(service.update(matrix.id, { releaseYear: 2000 })).resolves.toMatchObject({
        id: matrix.id,
        releaseYear: 2000,
      });
    });

    it('deletes a movie with only its own reviews, in one transaction', async () => {
      const inception = await service.create(admin, { ...input, title: 'Inception' });
      const review = { authorId: admin.id, rating: 8, text: null };
      const deleted = await reviews.create({ ...review, movieId: matrix.id });
      const kept = await reviews.create({ ...review, movieId: inception.id });

      await service.delete(matrix.id);

      await expect(service.getById(matrix.id)).rejects.toThrow(NotFoundError);
      await expect(reviews.findById(deleted.id)).resolves.toBeNull();
      await expect(reviews.findById(kept.id)).resolves.toEqual(kept);
      expect(transactions.runs).toBe(1);
    });
  });

  it.each([
    ['getById', (target: MovieService) => target.getById(unknownId)],
    ['update', (target: MovieService) => target.update(unknownId, { title: 'Ghost' })],
    ['delete', (target: MovieService) => target.delete(unknownId)],
  ])('fails %s for an unknown movie', async (_name, action) => {
    await expect(action(service)).rejects.toThrow(new NotFoundError('Movie'));
  });
});
