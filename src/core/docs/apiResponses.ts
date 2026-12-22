import type { ResponseConfig, ZodRequestBody } from '@asteasolutions/zod-to-openapi';
import { z, type ZodType } from 'zod';

const errorDescriptions = {
  400: 'Invalid request',
  401: 'Authentication required',
  403: 'Not allowed',
  404: 'Resource not found',
  409: 'Conflict with existing data',
  429: 'Too many requests',
} as const;

type ErrorStatus = keyof typeof errorDescriptions;

const errorSchema = z
  .object({
    error: z.object({
      code: z.string(),
      message: z.string(),
      details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
    }),
  })
  .meta({ id: 'Error' });

const paginationMetaSchema = z
  .object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
  .meta({ id: 'PaginationMeta' });

const json = (schema: ZodType) => ({ content: { 'application/json': { schema } } });

export const bearerAuth = [{ bearerAuth: [] }];

export const jsonBody = (schema: ZodType): ZodRequestBody => ({ required: true, ...json(schema) });

export const dataResponse = (description: string, schema: ZodType): ResponseConfig => ({
  description,
  ...json(z.object({ data: schema })),
});

export const paginatedResponse = (description: string, schema: ZodType): ResponseConfig => ({
  description,
  ...json(z.object({ data: z.array(schema), meta: paginationMetaSchema })),
});

export const noContentResponse: ResponseConfig = { description: 'Done, no content' };

export const errorResponses = (...statuses: readonly ErrorStatus[]): Record<number, ResponseConfig> =>
  Object.fromEntries(
    statuses.map((status) => [status, { description: errorDescriptions[status], ...json(errorSchema) }]),
  );
