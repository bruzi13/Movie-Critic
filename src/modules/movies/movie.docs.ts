import type { RouteConfig } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  bearerAuth,
  dataResponse,
  errorResponses,
  jsonBody,
  noContentResponse,
  paginatedResponse,
} from '../../core/docs/apiResponses';
import { idParamsSchema } from '../../core/validation/idParams';
import { genres } from './Movie';
import { createMovieSchema, movieSearchSchema, topMoviesSchema, updateMovieSchema } from './movie.schemas';

const movieResponseSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    releaseYear: z.number().int(),
    genres: z.array(z.enum(genres)),
    director: z.string(),
    cast: z.array(z.string()),
    description: z.string(),
    createdBy: z
      .string()
      .nullable()
      .meta({ description: 'Username of the admin who added the movie, null once deleted' }),
    averageRating: z
      .number()
      .nullable()
      .meta({ description: 'Average review rating, null before any review' }),
    reviewCount: z.number().int().meta({ description: 'Number of reviews written on the movie' }),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Movie' });

const tags = ['Movies'];

export const movieDocs: readonly RouteConfig[] = [
  {
    method: 'get',
    path: '/',
    tags,
    summary: 'Search, filter, sort and page through movies',
    request: { query: movieSearchSchema },
    responses: { 200: paginatedResponse('Movies page', movieResponseSchema), ...errorResponses(400) },
  },
  {
    method: 'get',
    path: '/top',
    tags,
    summary: 'List the top rated movies',
    description: 'Highest average first; ties go to the movie with more reviews.',
    request: { query: topMoviesSchema },
    responses: {
      200: dataResponse('Top rated movies', z.array(movieResponseSchema)),
      ...errorResponses(400),
    },
  },
  {
    method: 'get',
    path: '/{id}',
    tags,
    summary: 'Get movie details, including rating and review count',
    request: { params: idParamsSchema },
    responses: { 200: dataResponse('The movie', movieResponseSchema), ...errorResponses(400, 404) },
  },
  {
    method: 'post',
    path: '/',
    tags,
    summary: 'Add a movie (admin)',
    security: bearerAuth,
    request: { body: jsonBody(createMovieSchema) },
    responses: {
      201: dataResponse('The created movie', movieResponseSchema),
      ...errorResponses(400, 401, 403, 409),
    },
  },
  {
    method: 'patch',
    path: '/{id}',
    tags,
    summary: 'Edit a movie (admin)',
    security: bearerAuth,
    request: { params: idParamsSchema, body: jsonBody(updateMovieSchema) },
    responses: {
      200: dataResponse('The updated movie', movieResponseSchema),
      ...errorResponses(400, 401, 403, 404, 409),
    },
  },
  {
    method: 'delete',
    path: '/{id}',
    tags,
    summary: 'Delete a movie and its reviews (admin)',
    security: bearerAuth,
    request: { params: idParamsSchema },
    responses: { 204: noContentResponse, ...errorResponses(400, 401, 403, 404) },
  },
];
