import type { TransactionRunner } from '../../core/database/TransactionRunner';
import { NotFoundError } from '../../core/errors/AppError';
import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { OwnershipPolicy } from '../../core/policies/OwnershipPolicy';
import type { MovieReader } from '../movies/MovieRepository';
import type { RatingCalculator } from '../ratings/RatingService';
import type { User } from '../users/User';
import type { UserReader } from '../users/UserRepository';
import type { Review } from './Review';
import type { ReviewChanges, ReviewInput, ReviewListQuery } from './review.schemas';
import type { ReviewRepository } from './ReviewRepository';

export class ReviewService {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly movies: MovieReader,
    private readonly users: UserReader,
    private readonly ratings: RatingCalculator,
    private readonly ownership: OwnershipPolicy,
    private readonly transactions: TransactionRunner,
  ) {}

  async listByMovie(movieId: string, query: ReviewListQuery): Promise<Page<Review>> {
    await this.assertMovieExists(movieId);
    return this.reviews.listByMovie(movieId, query);
  }

  async listByAuthor(userId: string, pagination: Pagination): Promise<Page<Review>> {
    if (!(await this.users.findById(userId))) throw new NotFoundError('User');
    return this.reviews.listByAuthor(userId, pagination);
  }

  async getById(id: string): Promise<Review> {
    return ReviewService.found(await this.reviews.findById(id));
  }

  create(actor: User, movieId: string, input: ReviewInput): Promise<Review> {
    return this.transactions.run(async () => {
      await this.assertMovieExists(movieId);
      const review = await this.reviews.create({ ...input, movieId, authorId: actor.id });
      await this.ratings.recalculate(movieId);
      return review;
    });
  }

  update(actor: User, id: string, changes: ReviewChanges): Promise<Review> {
    return this.transactions.run(async () => {
      const { movieId } = await this.getModifiable(actor, id);
      const updated = ReviewService.found(await this.reviews.update(id, changes));
      await this.ratings.recalculate(movieId);
      return updated;
    });
  }

  delete(actor: User, id: string): Promise<void> {
    return this.transactions.run(async () => {
      const { movieId } = await this.getModifiable(actor, id);
      await this.reviews.delete(id);
      await this.ratings.recalculate(movieId);
    });
  }

  private async getModifiable(actor: User, id: string): Promise<Review> {
    const review = await this.getById(id);
    this.ownership.assertCanModify(actor, review.authorId);
    return review;
  }

  private async assertMovieExists(movieId: string): Promise<void> {
    if (!(await this.movies.exists(movieId))) throw new NotFoundError('Movie');
  }

  private static found(review: Review | null): Review {
    if (!review) throw new NotFoundError('Review');
    return review;
  }
}
