import type { RouteConfig } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { bearerAuth, dataResponse, errorResponses, jsonBody } from '../../core/docs/apiResponses';
import { userResponseSchema } from '../users/user.docs';
import { loginSchema, registerSchema } from './auth.schemas';

const authResultSchema = z.object({ user: userResponseSchema, token: z.string() }).meta({ id: 'AuthResult' });

const tags = ['Auth'];

export const authDocs: readonly RouteConfig[] = [
  {
    method: 'post',
    path: '/register',
    tags,
    summary: 'Register a new user',
    request: { body: jsonBody(registerSchema) },
    responses: {
      201: dataResponse('Registered and signed in', authResultSchema),
      ...errorResponses(400, 409, 429),
    },
  },
  {
    method: 'post',
    path: '/login',
    tags,
    summary: 'Sign in with email and password',
    request: { body: jsonBody(loginSchema) },
    responses: { 200: dataResponse('Signed in', authResultSchema), ...errorResponses(400, 401, 429) },
  },
  {
    method: 'get',
    path: '/me',
    tags,
    summary: 'Get the signed-in user',
    security: bearerAuth,
    responses: { 200: dataResponse('The signed-in user', userResponseSchema), ...errorResponses(401, 429) },
  },
];
