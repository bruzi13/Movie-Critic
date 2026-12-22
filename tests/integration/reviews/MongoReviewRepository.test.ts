import { Types } from 'mongoose';
import { MongoDatabase } from '../../../src/core/database/MongoDatabase';
import { ConflictError } from '../../../src/core/errors/AppError';
import type { Review } from '../../../src/modules/reviews/Review';
import { reviewListSchema } from '../../../src/modules/reviews/review.schemas';
import { MongoReviewRepository } from '../../../src/modules/reviews/MongoReviewRepository';
import type { User } from '../../../src/modules/users/User';
import { MongoUserRepository } from '../../../src/modules/users/MongoUserRepository';
import { InMemoryMongo } from '../../support/InMemoryMongo';

const matrix = new Types.ObjectId().toString();
const inception = new Types.ObjectId().toString();
const unknownId = new Types.ObjectId().toString();

describe('MongoReviewRepository', () => {
  const mongo = new InMemoryMongo();
  let database: MongoDatabase;
  let reviews: MongoReviewRepository;
  let users: MongoUserRepository;
  let neo: User;
  let trinity: User;

  beforeAll(async () => {
    await mongo.start();
    database = new MongoDatabase(mongo.uri);
    users = new MongoUserRepository(database.connection);
    reviews = new MongoReviewRepository(database.connection);
    await database.connect();
  });

  afterAll(async () => {
    await database.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    await mongo.clear(database.connection);
    neo = await users.create({ username: 'neo', email: 'neo@matrix.io', passwordHash: 'hash' });
    trinity = await users.create({ username: 'trinity', email: 'trinity@matrix.io', passwordHash: 'hash' });
  });

  const review = (author: User, movieId = matrix, rating = 8, text: string | null = 'Mind-bending') =>
    reviews.create({ movieId, authorId: author.id, rating, text });

  const list = async (page: Promise<{ items: readonly Review[]; total: number }>) => {
    const { items, total } = await page;
    return { authors: items.map(({ author, movieId }) => `${author}@${movieId}`), total };
  };

  it('creates a review with the author name', async () => {
    const created = await review(neo);

    expect(created).toEqual({
      id: expect.any(String),
      movieId: matrix,
      authorId: neo.id,
      author: 'neo',
      rating: 8,
      text: 'Mind-bending',
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
  });

  it('allows only one review per user per movie', async () => {
    await review(neo);

    await expect(review(neo, matrix, 3)).rejects.toThrow(
      new ConflictError('You have already reviewed this movie'),
    );
    await expect(review(neo, inception)).resolves.toMatchObject({ movieId: inception });
    await expect(review(trinity)).resolves.toMatchObject({ author: 'trinity' });
  });

  it('finds a review by id', async () => {
    const created = await review(neo);

    await expect(reviews.findById(created.id)).resolves.toEqual(created);
    await expect(reviews.findById(unknownId)).resolves.toBeNull();
  });

  it('updates the rating and clears the text', async () => {
    const created = await review(neo);

    await expect(reviews.update(created.id, { rating: 9, text: null })).resolves.toEqual({
      ...created,
      rating: 9,
      text: null,
      updatedAt: expect.any(Date),
    });
    await expect(reviews.update(unknownId, { rating: 9 })).resolves.toBeNull();
  });

  it('deletes a review once', async () => {
    const created = await review(neo);

    await expect(reviews.delete(created.id)).resolves.toBe(true);
    await expect(reviews.delete(created.id)).resolves.toBe(false);
  });

  it('deletes all the reviews of a movie', async () => {
    await review(neo);
    await review(trinity);
    await review(neo, inception);

    await reviews.deleteByMovie(matrix);

    await expect(reviews.ratingStats(matrix)).resolves.toMatchObject({ count: 0 });
    await expect(reviews.ratingStats(inception)).resolves.toMatchObject({ count: 1 });
  });

  it('deletes all the reviews of an author and tells which movies they were on', async () => {
    await review(neo);
    await review(neo, inception);
    const kept = await review(trinity);

    const movieIds = await reviews.deleteByAuthor(neo.id);

    expect([...movieIds].sort()).toEqual([matrix, inception].sort());
    await expect(list(reviews.listByAuthor(neo.id, { page: 1, limit: 10 }))).resolves.toMatchObject({
      total: 0,
    });
    await expect(reviews.findById(kept.id)).resolves.toEqual(kept);
  });

  it('sums and counts the ratings of a movie', async () => {
    await review(neo, matrix, 7);
    await review(trinity, matrix, 8);
    await review(neo, inception, 2);

    await expect(reviews.ratingStats(matrix)).resolves.toEqual({ total: 15, count: 2 });
    await expect(reviews.ratingStats(unknownId)).resolves.toEqual({ total: 0, count: 0 });
  });

  describe('listing', () => {
    beforeEach(async () => {
      await review(neo, matrix, 6);
      await review(trinity, matrix, 9);
      await review(neo, inception, 7);
    });

    it('lists only the reviews of a movie, newest first', async () => {
      await expect(list(reviews.listByMovie(matrix, reviewListSchema.parse({})))).resolves.toEqual({
        authors: [`trinity@${matrix}`, `neo@${matrix}`],
        total: 2,
      });
    });

    it('sorts by rating, highest first', async () => {
      await review(
        await users.create({ username: 'morpheus', email: 'm@matrix.io', passwordHash: 'h' }),
        matrix,
        10,
      );

      const { authors } = await list(reviews.listByMovie(matrix, reviewListSchema.parse({ sort: 'rating' })));

      expect(authors).toEqual([`morpheus@${matrix}`, `trinity@${matrix}`, `neo@${matrix}`]);
    });

    it("lists a user's reviews, newest first, with paging", async () => {
      const page = reviews.listByAuthor(neo.id, { page: 1, limit: 1 });

      await expect(list(page)).resolves.toEqual({ authors: [`neo@${inception}`], total: 2 });
    });
  });
});
