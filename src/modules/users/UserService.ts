import type { TransactionRunner } from '../../core/database/TransactionRunner';
import { ForbiddenError, NotFoundError } from '../../core/errors/AppError';
import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { MovieCreatorCleaner } from '../movies/MovieRepository';
import type { RatingCalculator } from '../ratings/RatingService';
import type { AuthorReviewRemover } from '../reviews/ReviewRepository';
import type { User, UserRole } from './User';
import type { UserRepository } from './UserRepository';

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly movies: MovieCreatorCleaner,
    private readonly reviews: AuthorReviewRemover,
    private readonly ratings: RatingCalculator,
    private readonly transactions: TransactionRunner,
  ) {}

  async getById(actor: User, id: string): Promise<User> {
    if (actor.role !== 'admin' && actor.id !== id) throw new ForbiddenError();
    return UserService.found(await this.users.findById(id));
  }

  list(pagination: Pagination): Promise<Page<User>> {
    return this.users.list(pagination);
  }

  async changeRole(actor: User, id: string, role: UserRole): Promise<User> {
    UserService.assertNotSelf(actor, id, 'change their own role');
    return UserService.found(await this.users.updateRole(id, role));
  }

  async delete(actor: User, id: string): Promise<void> {
    UserService.assertNotSelf(actor, id, 'delete themselves');
    await this.transactions.run(async () => {
      if (!(await this.users.delete(id))) throw new NotFoundError('User');
      await this.movies.clearCreator(id);
      for (const movieId of await this.reviews.deleteByAuthor(id)) await this.ratings.recalculate(movieId);
    });
  }

  private static assertNotSelf(actor: User, id: string, action: string): void {
    if (actor.id === id) throw new ForbiddenError(`Admins cannot ${action}`);
  }

  private static found(user: User | null): User {
    if (!user) throw new NotFoundError('User');
    return user;
  }
}
