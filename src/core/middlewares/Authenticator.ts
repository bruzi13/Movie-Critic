import type { RequestHandler } from 'express';
import type { UserRole } from '../../modules/users/User';
import type { UserRepository } from '../../modules/users/UserRepository';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import type { TokenService } from '../security/TokenService';

export class Authenticator {
  constructor(
    private readonly tokens: TokenService,
    private readonly users: UserRepository,
  ) {}

  readonly authenticate: RequestHandler = async (req, _res, next) => {
    const userId = this.tokens.verify(Authenticator.extractToken(req.headers.authorization));
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedError('Invalid or expired token');
    req.user = user;
    next();
  };

  authorize(...roles: readonly UserRole[]): RequestHandler {
    return (req, _res, next) => {
      if (!req.user) throw new UnauthorizedError();
      if (!roles.includes(req.user.role)) throw new ForbiddenError();
      next();
    };
  }

  private static extractToken(header: string | undefined): string {
    const [scheme, token] = header?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedError();
    return token;
  }
}
