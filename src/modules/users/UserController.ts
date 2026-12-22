import type { RequestHandler } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { Pagination } from '../../core/pagination/Pagination';
import type { IdParams } from '../../core/validation/idParams';
import type { ChangeRole } from './user.schemas';
import type { UserService } from './UserService';

export class UserController extends BaseController {
  constructor(private readonly users: UserService) {
    super();
  }

  readonly list: RequestHandler = async (req, res) => {
    const pagination = req.query as unknown as Pagination;
    this.paginated(res, await this.users.list(pagination), pagination);
  };

  readonly getById: RequestHandler<IdParams> = async (req, res) => {
    this.ok(res, await this.users.getById(this.currentUser(req), req.params.id));
  };

  readonly changeRole: RequestHandler<IdParams, unknown, ChangeRole> = async (req, res) => {
    this.ok(res, await this.users.changeRole(this.currentUser(req), req.params.id, req.body.role));
  };

  readonly delete: RequestHandler<IdParams> = async (req, res) => {
    await this.users.delete(this.currentUser(req), req.params.id);
    this.noContent(res);
  };
}
