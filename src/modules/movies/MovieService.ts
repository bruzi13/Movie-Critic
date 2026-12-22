import { NotFoundError } from '../../core/errors/AppError';
import type { Page } from '../../core/pagination/Pagination';
import type { User } from '../users/User';
import type { Movie } from './Movie';
import type { MovieChanges, MovieInput, MovieSearch } from './movie.schemas';
import type { MovieRepository } from './MovieRepository';

export class MovieService {
  constructor(private readonly movies: MovieRepository) {}

  search(query: MovieSearch): Promise<Page<Movie>> {
    return this.movies.search(query);
  }

  async getById(id: string): Promise<Movie> {
    return MovieService.found(await this.movies.findById(id));
  }

  create(actor: User, input: MovieInput): Promise<Movie> {
    return this.movies.create({ ...input, createdBy: actor.id });
  }

  async update(id: string, changes: MovieChanges): Promise<Movie> {
    return MovieService.found(await this.movies.update(id, changes));
  }

  async delete(id: string): Promise<void> {
    if (!(await this.movies.delete(id))) throw new NotFoundError('Movie');
  }

  private static found(movie: Movie | null): Movie {
    if (!movie) throw new NotFoundError('Movie');
    return movie;
  }
}
