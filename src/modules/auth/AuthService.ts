import { UnauthorizedError } from '../../core/errors/AppError';
import type { PasswordHasher } from '../../core/security/PasswordHasher';
import type { TokenService } from '../../core/security/TokenService';
import type { User } from '../users/User';
import type { UserRepository } from '../users/UserRepository';
import type { Credentials, Registration } from './auth.schemas';

export interface AuthResult {
  readonly user: User;
  readonly token: string;
}

export class AuthService {
  private readonly timingEqualizerHash: Promise<string>;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {
    this.timingEqualizerHash = hasher.hash('timing-equalizer');
  }

  async register({ username, email, password }: Registration): Promise<AuthResult> {
    const user = await this.users.create({ username, email, passwordHash: await this.hasher.hash(password) });
    return this.issueToken(user);
  }

  async login({ email, password }: Credentials): Promise<AuthResult> {
    const credentials = await this.users.findCredentialsByEmail(email);
    const hash = credentials?.passwordHash ?? (await this.timingEqualizerHash);
    const passwordMatches = await this.hasher.compare(password, hash);
    if (!credentials || !passwordMatches) throw new UnauthorizedError('Invalid credentials');
    return this.issueToken(credentials.user);
  }

  private issueToken(user: User): AuthResult {
    return { user, token: this.tokens.sign(user.id) };
  }
}
