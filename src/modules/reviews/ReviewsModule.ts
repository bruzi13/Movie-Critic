import { Router } from 'express';
import type { RouteModule } from '../../core/http/RouteModule';
import type { Authenticator } from '../../core/middlewares/Authenticator';
import { RequestValidator } from '../../core/middlewares/RequestValidator';
import { paginationSchema } from '../../core/pagination/Pagination';
import { idParamsSchema } from '../../core/validation/idParams';
import { reviewDocs } from './review.docs';
import {
  createReviewSchema,
  movieIdParamsSchema,
  reviewListSchema,
  updateReviewSchema,
  userIdParamsSchema,
} from './review.schemas';
import type { ReviewController } from './ReviewController';

export class ReviewsModule implements RouteModule {
  readonly path = '';
  readonly router = Router();
  readonly docs = reviewDocs;

  constructor(controller: ReviewController, { authenticate }: Authenticator) {
    this.router
      .get(
        '/movies/:movieId/reviews',
        new RequestValidator({ params: movieIdParamsSchema, query: reviewListSchema }).handle,
        controller.listByMovie,
      )
      .post(
        '/movies/:movieId/reviews',
        authenticate,
        new RequestValidator({ params: movieIdParamsSchema, body: createReviewSchema }).handle,
        controller.create,
      )
      .get('/reviews/:id', new RequestValidator({ params: idParamsSchema }).handle, controller.getById)
      .patch(
        '/reviews/:id',
        authenticate,
        new RequestValidator({ params: idParamsSchema, body: updateReviewSchema }).handle,
        controller.update,
      )
      .delete(
        '/reviews/:id',
        authenticate,
        new RequestValidator({ params: idParamsSchema }).handle,
        controller.delete,
      )
      .get(
        '/users/:userId/reviews',
        new RequestValidator({ params: userIdParamsSchema, query: paginationSchema }).handle,
        controller.listByAuthor,
      );
  }
}
