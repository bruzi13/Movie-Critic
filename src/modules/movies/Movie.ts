import type { MovieInput } from './movie.schemas';

export const genres = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Music',
  'Mystery',
  'Romance',
  'SciFi',
  'Thriller',
  'War',
  'Western',
] as const;

export type Genre = (typeof genres)[number];

export const firstFilmYear = 1888;

export const movieSortFields = ['rating', 'year', 'title', 'newest'] as const;

export type MovieSortField = (typeof movieSortFields)[number];

export const defaultSortOrder: Readonly<Record<MovieSortField, 'asc' | 'desc'>> = {
  rating: 'desc',
  year: 'desc',
  title: 'asc',
  newest: 'desc',
};

export interface Movie {
  readonly id: string;
  readonly title: string;
  readonly releaseYear: number;
  readonly genres: readonly Genre[];
  readonly director: string;
  readonly cast: readonly string[];
  readonly description: string;
  readonly createdBy: string | null;
  readonly averageRating: number | null;
  readonly reviewCount: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface MovieRating {
  readonly averageRating: number | null;
  readonly reviewCount: number;
}

export type NewMovie = MovieInput & { readonly creatorId: string };
