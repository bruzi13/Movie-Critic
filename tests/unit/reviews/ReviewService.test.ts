import { Types } from 'mongoose';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../src/core/errors/AppError';
import { OwnershipPolicy } from '../../../src/core/policies/OwnershipPolicy';
import type { Movie } from '../../../src/modules/movies/Movie';
import { RatingService } from '../../../src/modules/ratings/RatingService';
import type { Review } from '../../../src/modules/reviews/Review';
import { reviewListSchema } from '../../../src/modules/reviews/review.schemas';
import { ReviewService } from '../../../src/modules/reviews/ReviewService';
import type { User } from '../../../src/modules/users/User';
import { FakeTransactionRunner } from '../../support/fakes/FakeTransactionRunner';
import { InMemoryMovieRepository } from '../../support/fakes/InMemoryMovieRepository';
import { InMemoryReviewRepository } from '../../support/fakes/InMemoryReviewRepository';
import { InMemoryUserRepository } from '../../support/fakes/InMemoryUserRepository';

const unknownId = new Types.ObjectId().toString();

describe('ReviewService', () => {
  let movies: InMemoryMovieRepository;
  let transactions: FakeTransactionRunner;
  let service: ReviewService;
  let admin: User;
  let neo: User;
  let trinity: User;
  let matrix: Movie;

  beforeEach(async () => {
    const users = new InMemoryUserRepository();
    const reviews = new InMemoryReviewRepository(users);
    movies = new InMemoryMovieRepository(users);
    transactions = new FakeTransactionRunner();
    service = new ReviewService(
      reviews,
      movies,
      users,
      new RatingService(reviews, movies),
      new OwnershipPolicy(),
      transactions,
    );
    admin = await users.seed('morpheus', 'admin');
    neo = await users.seed('neo');
    trinity = await users.seed('trinity');
    matrix = await movies.create({
      title: 'The Matrix',
      releaseYear: 1999,
      genres: ['SciFi'],
      director: 'Lana Wachowski',
      cast: [],
      description: '',
      creatorId: admin.id,
    });
  });

  const ratingOf = async (movie: Movie) => {
    const current = await movies.findById(movie.id);
    return current && { averageRating: current.averageRating, reviewCount: current.reviewCount };
  };

  describe('create', () => {
    it('stores the review with its author and updates the movie rating', async () => {
      const review = await service.create(neo, matrix.id, { rating: 8, text: 'Mind-bending' });

      expect(review).toMatchObject({ movieId: matrix.id, authorId: neo.id, author: 'neo', rating: 8 });
      await expect(ratingOf(matrix)).resolves.toEqual({ averageRating: 8, reviewCount: 1 });
      expect(transactions.runs).toBe(1);
    });

    it('averages the ratings of all reviewers', async () => {
      await service.create(neo, matrix.id, { rating: 7, text: null });
      await service.create(trinity, matrix.id, { rating: 8, text: null });
      await service.create(admin, matrix.id, { rating: 8, text: null });

      await expect(ratingOf(matrix)).resolves.toEqual({ averageRating: 7.7, reviewCount: 3 });
    });

    it('rejects a second review of the same movie', async () => {
      await service.create(neo, matrix.id, { rating: 8, text: null });

      await expect(service.create(neo, matrix.id, { rating: 2, text: null })).rejects.toThrow(ConflictError);
    });

    it('fails for an unknown movie', async () => {
      await expect(service.create(neo, unknownId, { rating: 8, text: null })).rejects.toThrow(
        new NotFoundError('Movie'),
      );
    });
  });

  describe('with an existing review', () => {
    let review: Review;

    beforeEach(async () => {
      review = await service.create(neo, matrix.id, { rating: 8, text: 'Mind-bending' });
    });

    it.each([
      ['the author', () => neo],
      ['an admin', () => admin],
    ])('lets %s update it and recalculates the rating', async (_who, actor) => {
      await expect(service.update(actor(), review.id, { rating: 4 })).resolves.toMatchObject({
        rating: 4,
        text: 'Mind-bending',
      });
      await expect(ratingOf(matrix)).resolves.toEqual({ averageRating: 4, reviewCount: 1 });
    });

    it('lets the author delete it and clears the rating', async () => {
      await service.delete(neo, review.id);

      await expect(service.getById(review.id)).rejects.toThrow(new NotFoundError('Review'));
      await expect(ratingOf(matrix)).resolves.toEqual({ averageRating: null, reviewCount: 0 });
    });

    it('forbids another user from changing it', async () => {
      await expect(service.update(trinity, review.id, { rating: 1 })).rejects.toThrow(ForbiddenError);
      await expect(service.delete(trinity, review.id)).rejects.toThrow(ForbiddenError);
      await expect(service.getById(review.id)).resolves.toMatchObject({ rating: 8 });
    });

    it('lists it for its movie and its author', async () => {
      await expect(service.listByMovie(matrix.id, reviewListSchema.parse({}))).resolves.toEqual({
        items: [review],
        total: 1,
      });
      await expect(service.listByAuthor(neo.id, { page: 1, limit: 20 })).resolves.toEqual({
        items: [review],
        total: 1,
      });
    });
  });

  it.each([
    ['getById', 'Review', (target: ReviewService) => target.getById(unknownId)],
    ['update', 'Review', (target: ReviewService) => target.update(neo, unknownId, { rating: 1 })],
    ['delete', 'Review', (target: ReviewService) => target.delete(neo, unknownId)],
    [
      'listByMovie',
      'Movie',
      (target: ReviewService) => target.listByMovie(unknownId, reviewListSchema.parse({})),
    ],
    [
      'listByAuthor',
      'User',
      (target: ReviewService) => target.listByAuthor(unknownId, { page: 1, limit: 20 }),
    ],
  ])('fails %s for an unknown %s', async (_name, resource, action) => {
    await expect(action(service)).rejects.toThrow(new NotFoundError(resource));
  });
});
