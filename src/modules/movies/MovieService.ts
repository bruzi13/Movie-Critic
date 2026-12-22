import type { TransactionRunner } from '../../core/database/TransactionRunner';
import { NotFoundError } from '../../core/errors/AppError';
import type { Page } from '../../core/pagination/Pagination';
import type { MovieReviewRemover } from '../reviews/ReviewRepository';
import type { User } from '../users/User';
import type { Movie } from './Movie';
import type { MovieChanges, MovieInput, MovieSearch, TopMoviesQuery } from './movie.schemas';
import type { MovieRepository } from './MovieRepository';

export class MovieService {
  constructor(
    private readonly movies: MovieRepository,
    private readonly reviews: MovieReviewRemover,
    private readonly transactions: TransactionRunner,
  ) {}

  search(query: MovieSearch): Promise<Page<Movie>> {
    return this.movies.search(query);
  }

  topRated(query: TopMoviesQuery): Promise<readonly Movie[]> {
    return this.movies.topRated(query);
  }

  async getById(id: string): Promise<Movie> {
    return MovieService.found(await this.movies.findById(id));
  }

  create(actor: User, input: MovieInput): Promise<Movie> {
    return this.movies.create({ ...input, creatorId: actor.id });
  }

  async update(id: string, changes: MovieChanges): Promise<Movie> {
    return MovieService.found(await this.movies.update(id, changes));
  }

  delete(id: string): Promise<void> {
    return this.transactions.run(async () => {
      if (!(await this.movies.delete(id))) throw new NotFoundError('Movie');
      await this.reviews.deleteByMovie(id);
    });
  }

  private static found(movie: Movie | null): Movie {
    if (!movie) throw new NotFoundError('Movie');
    return movie;
  }
}
