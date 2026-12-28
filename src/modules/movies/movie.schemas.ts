import { z } from 'zod';
import { paginationSchema } from '../../core/pagination/Pagination';
import { firstFilmYear, genres, movieSortFields } from './Movie';

const text = (max: number) => z.string().trim().min(1).max(max);

const latestReleaseYear = () => new Date().getFullYear() + 5;

const movieFields = z.object({
  title: text(200),
  releaseYear: z
    .number()
    .int()
    .min(firstFilmYear)
    .refine((year) => year <= latestReleaseYear(), 'Must be at most 5 years from now'),
  genres: z
    .array(z.enum(genres))
    .min(1)
    .refine((values) => new Set(values).size === values.length, 'Must not contain duplicates'),
  director: text(100),
  cast: z.array(text(100)).max(50),
  description: z.string().trim().max(2000),
});

export const createMovieSchema = movieFields.extend({
  cast: movieFields.shape.cast.default([]),
  description: movieFields.shape.description.default(''),
});

export const updateMovieSchema = movieFields
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'At least one field is required');

export const movieSearchSchema = paginationSchema.extend({
  search: text(100).optional(),
  genre: z.enum(genres).optional(),
  year: z.coerce.number().int().min(firstFilmYear).optional(),
  director: text(100).optional(),
  minRating: z.coerce.number().min(1).max(10).optional(),
  sort: z.enum(movieSortFields).default('newest'),
  order: z.enum(['asc', 'desc']).optional(),
});

export const topMoviesSchema = z.object({
  limit: paginationSchema.shape.limit.unwrap().default(10),
  minReviews: z.coerce.number().int().min(1).default(3),
});

export type MovieInput = z.infer<typeof createMovieSchema>;
export type MovieChanges = z.infer<typeof updateMovieSchema>;
export type MovieSearch = z.infer<typeof movieSearchSchema>;
export type TopMoviesQuery = z.infer<typeof topMoviesSchema>;
