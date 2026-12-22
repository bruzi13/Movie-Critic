import { Router } from 'express';
import type { RouteModule } from '../../core/http/RouteModule';
import type { Authenticator } from '../../core/middlewares/Authenticator';
import { RequestValidator } from '../../core/middlewares/RequestValidator';
import { idParamsSchema } from '../../core/validation/idParams';
import { movieDocs } from './movie.docs';
import { createMovieSchema, movieSearchSchema, topMoviesSchema, updateMovieSchema } from './movie.schemas';
import type { MovieController } from './MovieController';

export class MoviesModule implements RouteModule {
  readonly path = '/movies';
  readonly router = Router();
  readonly docs = movieDocs;

  constructor(controller: MovieController, authenticator: Authenticator) {
    const admin = [authenticator.authenticate, authenticator.authorize('admin')];
    const validId = new RequestValidator({ params: idParamsSchema }).handle;

    this.router
      .get('/', new RequestValidator({ query: movieSearchSchema }).handle, controller.search)
      .get('/top', new RequestValidator({ query: topMoviesSchema }).handle, controller.topRated)
      .get('/:id', validId, controller.getById)
      .post('/', ...admin, new RequestValidator({ body: createMovieSchema }).handle, controller.create)
      .patch(
        '/:id',
        ...admin,
        new RequestValidator({ params: idParamsSchema, body: updateMovieSchema }).handle,
        controller.update,
      )
      .delete('/:id', ...admin, validId, controller.delete);
  }
}
