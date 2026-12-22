import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { TooManyRequestsError } from '../../core/errors/AppError';
import type { RouteModule } from '../../core/http/RouteModule';
import type { Authenticator } from '../../core/middlewares/Authenticator';
import { RequestValidator } from '../../core/middlewares/RequestValidator';
import { authDocs } from './auth.docs';
import { loginSchema, registerSchema } from './auth.schemas';
import type { AuthController } from './AuthController';

export class AuthModule implements RouteModule {
  private static readonly rateLimitWindowMs = 15 * 60 * 1000;

  readonly path = '/auth';
  readonly router = Router();
  readonly docs = authDocs;

  constructor(controller: AuthController, authenticator: Authenticator, requestsPerWindow: number) {
    this.router
      .use(
        rateLimit({
          windowMs: AuthModule.rateLimitWindowMs,
          limit: requestsPerWindow,
          standardHeaders: 'draft-8',
          legacyHeaders: false,
          handler: () => {
            throw new TooManyRequestsError();
          },
        }),
      )
      .post('/register', new RequestValidator({ body: registerSchema }).handle, controller.register)
      .post('/login', new RequestValidator({ body: loginSchema }).handle, controller.login)
      .get('/me', authenticator.authenticate, controller.me);
  }
}
