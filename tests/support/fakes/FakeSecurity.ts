import type { PasswordHasher } from '../../../src/core/security/PasswordHasher';
import type { TokenService } from '../../../src/core/security/TokenService';

export class FakePasswordHasher implements PasswordHasher {
  readonly compare = jest.fn((password: string, hash: string) =>
    Promise.resolve(hash === `hashed:${password}`),
  );

  hash(password: string): Promise<string> {
    return Promise.resolve(`hashed:${password}`);
  }
}

export class FakeTokenService implements TokenService {
  sign(userId: string): string {
    return `token:${userId}`;
  }

  verify(token: string): string {
    return token.replace('token:', '');
  }
}
