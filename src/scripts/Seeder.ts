import { randomUUID } from 'node:crypto';
import type { TransactionRunner } from '../core/database/TransactionRunner';
import { ConflictError } from '../core/errors/AppError';
import type { PasswordHasher } from '../core/security/PasswordHasher';
import type { Registration } from '../modules/auth/auth.schemas';
import { movieSearchSchema } from '../modules/movies/movie.schemas';
import type { MovieService } from '../modules/movies/MovieService';
import type { ReviewService } from '../modules/reviews/ReviewService';
import type { User } from '../modules/users/User';
import type { UserRepository } from '../modules/users/UserRepository';
import { sampleMovies } from './sampleData';

export class Seeder {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly movies: MovieService,
    private readonly reviews: ReviewService,
    private readonly transactions: TransactionRunner,
  ) {}

  async run(admin: Registration): Promise<void> {
    const creator = (await this.findAdmin(admin.email)) ?? (await this.createAdmin(admin));
    const { total } = await this.movies.search(movieSearchSchema.parse({ limit: 1 }));
    if (total === 0) await this.addSampleMovies(creator);
  }

  private async findAdmin(email: string): Promise<User | undefined> {
    const user = (await this.users.findCredentialsByEmail(email))?.user;
    if (user?.role === 'user') throw new ConflictError('Admin email belongs to a regular user');
    return user;
  }

  private createAdmin(admin: Registration): Promise<User> {
    return this.transactions.run(async () => {
      const { id } = await this.createUser(admin);
      const promoted = await this.users.updateRole(id, 'admin');
      if (!promoted) throw new Error('Failed to promote the admin');
      return promoted;
    });
  }

  private async addSampleMovies(creator: User): Promise<void> {
    const reviewers = new Map<string, User>();
    for (const { movie, reviews } of sampleMovies) {
      const { id } = await this.movies.create(creator, movie);
      for (const [username, review] of Object.entries(reviews)) {
        const reviewer = reviewers.get(username) ?? (await this.createReviewer(username));
        reviewers.set(username, reviewer);
        await this.reviews.create(reviewer, id, review);
      }
    }
  }

  private createReviewer(username: string): Promise<User> {
    return this.createUser({ username, email: `${username}@example.com`, password: randomUUID() });
  }

  private async createUser({ username, email, password }: Registration): Promise<User> {
    return this.users.create({ username, email, passwordHash: await this.hasher.hash(password) });
  }
}
