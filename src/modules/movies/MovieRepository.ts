import type { Page } from '../../core/pagination/Pagination';
import type { Movie, MovieRating, NewMovie } from './Movie';
import type { MovieChanges, MovieSearch, TopMoviesQuery } from './movie.schemas';

export interface MovieReader {
  exists(id: string): Promise<boolean>;
}

export interface MovieRatingWriter {
  updateRating(id: string, rating: MovieRating): Promise<void>;
}

export interface MovieCreatorCleaner {
  clearCreator(userId: string): Promise<void>;
}

export interface MovieRepository extends MovieReader, MovieRatingWriter, MovieCreatorCleaner {
  create(movie: NewMovie): Promise<Movie>;
  findById(id: string): Promise<Movie | null>;
  search(query: MovieSearch): Promise<Page<Movie>>;
  topRated(query: TopMoviesQuery): Promise<readonly Movie[]>;
  update(id: string, changes: MovieChanges): Promise<Movie | null>;
  delete(id: string): Promise<boolean>;
}
