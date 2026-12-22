import { z } from 'zod';
import { paginationSchema } from '../../core/pagination/Pagination';
import { objectIdSchema } from '../../core/validation/idParams';
import { reviewSortFields } from './Review';

const rating = z.number().int().min(1).max(10);

const text = z
  .string()
  .trim()
  .max(2000)
  .nullable()
  .transform((value) => (value === '' ? null : value));

export const createReviewSchema = z.object({ rating, text: text.default(null) });

export const updateReviewSchema = z
  .object({ rating: rating.optional(), text: text.optional() })
  .refine((changes) => Object.keys(changes).length > 0, 'At least one field is required');

export const reviewListSchema = paginationSchema.extend({
  sort: z.enum(reviewSortFields).default('newest'),
});

export const movieIdParamsSchema = z.object({ movieId: objectIdSchema });

export const userIdParamsSchema = z.object({ userId: objectIdSchema });

export type ReviewInput = z.infer<typeof createReviewSchema>;
export type ReviewChanges = z.infer<typeof updateReviewSchema>;
export type ReviewListQuery = z.infer<typeof reviewListSchema>;
export type MovieIdParams = z.infer<typeof movieIdParamsSchema>;
export type UserIdParams = z.infer<typeof userIdParamsSchema>;
