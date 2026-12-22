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
import { paginationSchema } from '../../core/pagination/Pagination';
import { idParamsSchema } from '../../core/validation/idParams';
import {
  createReviewSchema,
  movieIdParamsSchema,
  reviewListSchema,
  updateReviewSchema,
  userIdParamsSchema,
} from './review.schemas';

const reviewResponseSchema = z
  .object({
    id: z.string(),
    movieId: z.string(),
    author: z.string().meta({ description: 'Username of the review author' }),
    rating: z.number().int().min(1).max(10),
    text: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Review' });

const tags = ['Reviews'];

export const reviewDocs: readonly RouteConfig[] = [
  {
    method: 'get',
    path: '/movies/{movieId}/reviews',
    tags,
    summary: 'List the reviews of a movie',
    request: { params: movieIdParamsSchema, query: reviewListSchema },
    responses: { 200: paginatedResponse('Reviews page', reviewResponseSchema), ...errorResponses(400, 404) },
  },
  {
    method: 'post',
    path: '/movies/{movieId}/reviews',
    tags,
    summary: 'Review a movie (once per user)',
    security: bearerAuth,
    request: { params: movieIdParamsSchema, body: jsonBody(createReviewSchema) },
    responses: {
      201: dataResponse('The created review', reviewResponseSchema),
      ...errorResponses(400, 401, 404, 409),
    },
  },
  {
    method: 'get',
    path: '/reviews/{id}',
    tags,
    summary: 'Get a review',
    request: { params: idParamsSchema },
    responses: { 200: dataResponse('The review', reviewResponseSchema), ...errorResponses(400, 404) },
  },
  {
    method: 'patch',
    path: '/reviews/{id}',
    tags,
    summary: 'Edit a review (author or admin)',
    description: 'Send `text` as an empty string or null to remove it.',
    security: bearerAuth,
    request: { params: idParamsSchema, body: jsonBody(updateReviewSchema) },
    responses: {
      200: dataResponse('The updated review', reviewResponseSchema),
      ...errorResponses(400, 401, 403, 404),
    },
  },
  {
    method: 'delete',
    path: '/reviews/{id}',
    tags,
    summary: 'Delete a review (author or admin)',
    security: bearerAuth,
    request: { params: idParamsSchema },
    responses: { 204: noContentResponse, ...errorResponses(400, 401, 403, 404) },
  },
  {
    method: 'get',
    path: '/users/{userId}/reviews',
    tags,
    summary: "List a user's reviews",
    request: { params: userIdParamsSchema, query: paginationSchema },
    responses: { 200: paginatedResponse('Reviews page', reviewResponseSchema), ...errorResponses(400, 404) },
  },
];
