import { Types } from 'mongoose';
import { ForbiddenError, NotFoundError } from '../../../src/core/errors/AppError';
import { RatingService } from '../../../src/modules/ratings/RatingService';
import type { User } from '../../../src/modules/users/User';
import { UserService } from '../../../src/modules/users/UserService';
import { FakeTransactionRunner } from '../../support/fakes/FakeTransactionRunner';
import { InMemoryMovieRepository } from '../../support/fakes/InMemoryMovieRepository';
import { InMemoryReviewRepository } from '../../support/fakes/InMemoryReviewRepository';
import { InMemoryUserRepository } from '../../support/fakes/InMemoryUserRepository';

const unknownId = new Types.ObjectId().toString();

describe('UserService', () => {
  let users: InMemoryUserRepository;
  let movies: InMemoryMovieRepository;
  let reviews: InMemoryReviewRepository;
  let transactions: FakeTransactionRunner;
  let service: UserService;
  let admin: User;
  let neo: User;
  let trinity: User;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    movies = new InMemoryMovieRepository(users);
    reviews = new InMemoryReviewRepository(users);
    transactions = new FakeTransactionRunner();
    service = new UserService(users, movies, reviews, new RatingService(reviews, movies), transactions);
    admin = await users.seed('morpheus', 'admin');
    neo = await users.seed('neo');
    trinity = await users.seed('trinity');
  });

  describe('getById', () => {
    it('lets a user read their own profile', async () => {
      await expect(service.getById(neo, neo.id)).resolves.toEqual(neo);
    });

    it('lets an admin read any profile', async () => {
      await expect(service.getById(admin, neo.id)).resolves.toEqual(neo);
    });

    it("forbids a user from reading another user's profile", async () => {
      await expect(service.getById(neo, trinity.id)).rejects.toThrow(ForbiddenError);
    });

    it('fails for an unknown user', async () => {
      await expect(service.getById(admin, unknownId)).rejects.toThrow(new NotFoundError('User'));
    });
  });

  it('lists users page by page', async () => {
    await expect(service.list({ page: 1, limit: 2 })).resolves.toEqual({ items: [trinity, neo], total: 3 });
  });

  describe('changeRole', () => {
    it("changes another user's role", async () => {
      await expect(service.changeRole(admin, neo.id, 'admin')).resolves.toMatchObject({ role: 'admin' });
    });

    it('forbids an admin from changing their own role', async () => {
      await expect(service.changeRole(admin, admin.id, 'user')).rejects.toThrow(
        new ForbiddenError('Admins cannot change their own role'),
      );
    });

    it('fails for an unknown user', async () => {
      await expect(service.changeRole(admin, unknownId, 'admin')).rejects.toThrow(NotFoundError);
    });
  });

  describe('delete', () => {
    it('deletes another user', async () => {
      await service.delete(admin, neo.id);

      await expect(users.findById(neo.id)).resolves.toBeNull();
    });

    it('removes their reviews, updates the ratings and keeps their movies, in one transaction', async () => {
      const matrix = await movies.create({
        title: 'The Matrix',
        releaseYear: 1999,
        genres: ['SciFi'],
        director: 'Lana Wachowski',
        cast: [],
        description: '',
        creatorId: neo.id,
      });
      await reviews.create({ movieId: matrix.id, authorId: neo.id, rating: 2, text: null });
      await reviews.create({ movieId: matrix.id, authorId: trinity.id, rating: 9, text: null });

      await service.delete(admin, neo.id);

      await expect(movies.findById(matrix.id)).resolves.toMatchObject({
        createdBy: null,
        averageRating: 9,
        reviewCount: 1,
      });
      expect(transactions.runs).toBe(1);
    });

    it('forbids an admin from deleting themselves', async () => {
      await expect(service.delete(admin, admin.id)).rejects.toThrow(
        new ForbiddenError('Admins cannot delete themselves'),
      );
    });

    it('fails for an unknown user', async () => {
      await expect(service.delete(admin, unknownId)).rejects.toThrow(NotFoundError);
    });
  });
});
