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
import { userRoles } from './User';
import { changeRoleSchema } from './user.schemas';

export const userResponseSchema = z
  .object({
    id: z.string(),
    username: z.string(),
    email: z.email(),
    role: z.enum(userRoles),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'User' });

const tags = ['Users'];

export const userDocs: readonly RouteConfig[] = [
  {
    method: 'get',
    path: '/',
    tags,
    summary: 'List users (admin)',
    security: bearerAuth,
    request: { query: paginationSchema },
    responses: { 200: paginatedResponse('Users page', userResponseSchema), ...errorResponses(400, 401, 403) },
  },
  {
    method: 'get',
    path: '/{id}',
    tags,
    summary: 'Get a user (self or admin)',
    security: bearerAuth,
    request: { params: idParamsSchema },
    responses: { 200: dataResponse('The user', userResponseSchema), ...errorResponses(400, 401, 403, 404) },
  },
  {
    method: 'patch',
    path: '/{id}/role',
    tags,
    summary: "Change a user's role (admin)",
    security: bearerAuth,
    request: { params: idParamsSchema, body: jsonBody(changeRoleSchema) },
    responses: {
      200: dataResponse('The updated user', userResponseSchema),
      ...errorResponses(400, 401, 403, 404),
    },
  },
  {
    method: 'delete',
    path: '/{id}',
    tags,
    summary: 'Delete a user and their reviews (admin)',
    description: 'Movies the user added are kept.',
    security: bearerAuth,
    request: { params: idParamsSchema },
    responses: { 204: noContentResponse, ...errorResponses(400, 401, 403, 404) },
  },
];
