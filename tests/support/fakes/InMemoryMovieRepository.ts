import { Types } from 'mongoose';
import type { Page } from '../../../src/core/pagination/Pagination';
import type { Movie, MovieRating, NewMovie } from '../../../src/modules/movies/Movie';
import type { MovieChanges, MovieSearch } from '../../../src/modules/movies/movie.schemas';
import type { MovieRepository } from '../../../src/modules/movies/MovieRepository';

export class InMemoryMovieRepository implements MovieRepository {
  private readonly records = new Map<string, Movie>();

  readonly search = jest.fn(({ page, limit }: MovieSearch): Promise<Page<Movie>> => {
    const movies = [...this.records.values()];
    return Promise.resolve({ items: movies.slice((page - 1) * limit, page * limit), total: movies.length });
  });

  create(movie: NewMovie): Promise<Movie> {
    const now = new Date();
    const created: Movie = {
      ...movie,
      id: new Types.ObjectId().toString(),
      averageRating: null,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(created.id, created);
    return Promise.resolve(created);
  }

  exists(id: string): Promise<boolean> {
    return Promise.resolve(this.records.has(id));
  }

  updateRating(id: string, rating: MovieRating): Promise<void> {
    const movie = this.records.get(id);
    if (movie) this.records.set(id, { ...movie, ...rating });
    return Promise.resolve();
  }

  clearCreator(userId: string): Promise<void> {
    for (const movie of this.records.values()) {
      if (movie.createdBy === userId) this.records.set(movie.id, { ...movie, createdBy: null });
    }
    return Promise.resolve();
  }

  findById(id: string): Promise<Movie | null> {
    return Promise.resolve(this.records.get(id) ?? null);
  }

  update(id: string, changes: MovieChanges): Promise<Movie | null> {
    const movie = this.records.get(id);
    if (!movie) return Promise.resolve(null);
    const defined = Object.entries(changes).filter(([, value]) => value !== undefined);
    const updated: Movie = { ...movie, ...Object.fromEntries(defined), updatedAt: new Date() };
    this.records.set(id, updated);
    return Promise.resolve(updated);
  }

  delete(id: string): Promise<boolean> {
    return Promise.resolve(this.records.delete(id));
  }
}
