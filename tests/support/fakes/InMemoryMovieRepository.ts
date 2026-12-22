import { Types } from 'mongoose';
import type { Page } from '../../../src/core/pagination/Pagination';
import type { Movie, MovieRating, NewMovie } from '../../../src/modules/movies/Movie';
import type { MovieChanges, MovieSearch, TopMoviesQuery } from '../../../src/modules/movies/movie.schemas';
import type { MovieRepository } from '../../../src/modules/movies/MovieRepository';
import type { UserReader } from '../../../src/modules/users/UserRepository';

export class InMemoryMovieRepository implements MovieRepository {
  private readonly records = new Map<string, Movie>();
  private readonly creators = new Map<string, string>();

  readonly topRated = jest.fn(({ limit, minReviews }: TopMoviesQuery): Promise<readonly Movie[]> => {
    const movies = [...this.records.values()].filter(({ reviewCount }) => reviewCount >= minReviews);
    return Promise.resolve(movies.slice(0, limit));
  });

  constructor(private readonly users: UserReader) {}

  readonly search = jest.fn(({ page, limit }: MovieSearch): Promise<Page<Movie>> => {
    const movies = [...this.records.values()];
    return Promise.resolve({ items: movies.slice((page - 1) * limit, page * limit), total: movies.length });
  });

  async create({ creatorId, ...movie }: NewMovie): Promise<Movie> {
    const now = new Date();
    const created: Movie = {
      ...movie,
      id: new Types.ObjectId().toString(),
      createdBy: (await this.users.findById(creatorId))?.username ?? null,
      averageRating: null,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(created.id, created);
    this.creators.set(created.id, creatorId);
    return created;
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
      if (this.creators.get(movie.id) === userId) this.records.set(movie.id, { ...movie, createdBy: null });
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
