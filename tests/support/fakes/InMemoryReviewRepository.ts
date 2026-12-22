import { Types } from 'mongoose';
import { ConflictError } from '../../../src/core/errors/AppError';
import type { Page, Pagination } from '../../../src/core/pagination/Pagination';
import type { RatingStats, RatingStatsSource } from '../../../src/modules/ratings/RatingService';
import type { NewReview, Review } from '../../../src/modules/reviews/Review';
import type { ReviewChanges, ReviewListQuery } from '../../../src/modules/reviews/review.schemas';
import type { ReviewRepository } from '../../../src/modules/reviews/ReviewRepository';
import type { UserReader } from '../../../src/modules/users/UserRepository';

export class InMemoryReviewRepository implements ReviewRepository, RatingStatsSource {
  private readonly records = new Map<string, Review>();

  constructor(private readonly users: UserReader) {}

  async create(review: NewReview): Promise<Review> {
    const all = [...this.records.values()];
    if (all.some(({ movieId, authorId }) => movieId === review.movieId && authorId === review.authorId)) {
      throw new ConflictError('You have already reviewed this movie');
    }
    const now = new Date();
    const author = (await this.users.findById(review.authorId))?.username ?? 'deleted user';
    const created: Review = {
      ...review,
      id: new Types.ObjectId().toString(),
      author,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(created.id, created);
    return created;
  }

  findById(id: string): Promise<Review | null> {
    return Promise.resolve(this.records.get(id) ?? null);
  }

  listByMovie(movieId: string, query: ReviewListQuery): Promise<Page<Review>> {
    return this.page((review) => review.movieId === movieId, query);
  }

  listByAuthor(authorId: string, pagination: Pagination): Promise<Page<Review>> {
    return this.page((review) => review.authorId === authorId, pagination);
  }

  update(id: string, changes: ReviewChanges): Promise<Review | null> {
    const review = this.records.get(id);
    if (!review) return Promise.resolve(null);
    const defined = Object.entries(changes).filter(([, value]) => value !== undefined);
    const updated: Review = { ...review, ...Object.fromEntries(defined), updatedAt: new Date() };
    this.records.set(id, updated);
    return Promise.resolve(updated);
  }

  delete(id: string): Promise<boolean> {
    return Promise.resolve(this.records.delete(id));
  }

  deleteByMovie(movieId: string): Promise<void> {
    for (const review of this.records.values()) {
      if (review.movieId === movieId) this.records.delete(review.id);
    }
    return Promise.resolve();
  }

  deleteByAuthor(authorId: string): Promise<readonly string[]> {
    const authored = [...this.records.values()].filter((review) => review.authorId === authorId);
    authored.forEach(({ id }) => this.records.delete(id));
    return Promise.resolve(authored.map(({ movieId }) => movieId));
  }

  ratingStats(movieId: string): Promise<RatingStats> {
    const ratings = [...this.records.values()].filter((review) => review.movieId === movieId);
    return Promise.resolve({
      total: ratings.reduce((sum, { rating }) => sum + rating, 0),
      count: ratings.length,
    });
  }

  private page(matches: (review: Review) => boolean, { page, limit }: Pagination): Promise<Page<Review>> {
    const reviews = [...this.records.values()].filter(matches).reverse();
    return Promise.resolve({ items: reviews.slice((page - 1) * limit, page * limit), total: reviews.length });
  }
}
