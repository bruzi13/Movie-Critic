import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/AppError';

export interface TokenService {
  sign(userId: string): string;
  verify(token: string): string;
}

export class JwtTokenService implements TokenService {
  private static readonly algorithm = 'HS256';

  constructor(
    private readonly secret: string,
    private readonly ttlSeconds: number,
  ) {}

  sign(userId: string): string {
    return jwt.sign({}, this.secret, {
      subject: userId,
      expiresIn: this.ttlSeconds,
      algorithm: JwtTokenService.algorithm,
    });
  }

  verify(token: string): string {
    const subject = this.decodeSubject(token);
    if (!subject) throw new UnauthorizedError('Invalid or expired token');
    return subject;
  }

  private decodeSubject(token: string): string | undefined {
    try {
      const payload = jwt.verify(token, this.secret, { algorithms: [JwtTokenService.algorithm] });
      return typeof payload === 'string' ? undefined : payload.sub;
    } catch {
      return undefined;
    }
  }
}
