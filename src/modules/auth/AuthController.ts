import type { RequestHandler } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { Credentials, Registration } from './auth.schemas';
import type { AuthService } from './AuthService';

export class AuthController extends BaseController {
  constructor(private readonly auth: AuthService) {
    super();
  }

  readonly register: RequestHandler = async (req, res) => {
    this.created(res, await this.auth.register(req.body as Registration));
  };

  readonly login: RequestHandler = async (req, res) => {
    this.ok(res, await this.auth.login(req.body as Credentials));
  };

  readonly me: RequestHandler = (req, res) => {
    this.ok(res, this.currentUser(req));
  };
}
