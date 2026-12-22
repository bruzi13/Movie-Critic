import type { Page } from '../../core/pagination/Pagination';
import type { Movie, NewMovie } from './Movie';
import type { MovieChanges, MovieSearch } from './movie.schemas';

export interface MovieRepository {
  create(movie: NewMovie): Promise<Movie>;
  findById(id: string): Promise<Movie | null>;
  search(query: MovieSearch): Promise<Page<Movie>>;
  update(id: string, changes: MovieChanges): Promise<Movie | null>;
  delete(id: string): Promise<boolean>;
}
