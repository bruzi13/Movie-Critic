import { Router } from 'express';
import type { RouteModule } from '../../core/http/RouteModule';
import type { Authenticator } from '../../core/middlewares/Authenticator';
import { RequestValidator } from '../../core/middlewares/RequestValidator';
import { paginationSchema } from '../../core/pagination/Pagination';
import { idParamsSchema } from '../../core/validation/idParams';
import { userDocs } from './user.docs';
import { changeRoleSchema } from './user.schemas';
import type { UserController } from './UserController';

export class UsersModule implements RouteModule {
  readonly path = '/users';
  readonly router = Router();
  readonly docs = userDocs;

  constructor(controller: UserController, authenticator: Authenticator) {
    const { authenticate } = authenticator;
    const adminOnly = authenticator.authorize('admin');
    const validId = new RequestValidator({ params: idParamsSchema }).handle;

    this.router
      .get(
        '/',
        authenticate,
        adminOnly,
        new RequestValidator({ query: paginationSchema }).handle,
        controller.list,
      )
      .get('/:id', authenticate, validId, controller.getById)
      .patch(
        '/:id/role',
        authenticate,
        adminOnly,
        new RequestValidator({ params: idParamsSchema, body: changeRoleSchema }).handle,
        controller.changeRole,
      )
      .delete('/:id', authenticate, adminOnly, validId, controller.delete);
  }
}
