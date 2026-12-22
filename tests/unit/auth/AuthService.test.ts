import { UnauthorizedError } from '../../../src/core/errors/AppError';
import { AuthService } from '../../../src/modules/auth/AuthService';
import { FakePasswordHasher, FakeTokenService } from '../../support/fakes/FakeSecurity';
import { InMemoryUserRepository } from '../../support/fakes/InMemoryUserRepository';

const registration = { username: 'neo', email: 'neo@matrix.io', password: 'Password1' };

describe('AuthService', () => {
  let users: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let auth: AuthService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    auth = new AuthService(users, hasher, new FakeTokenService());
  });

  it('registers a user with a hashed password and issues a token', async () => {
    const { user, token } = await auth.register(registration);

    expect(user).toMatchObject({ username: 'neo', email: 'neo@matrix.io', role: 'user' });
    expect(token).toBe(`token:${user.id}`);
    await expect(users.findCredentialsByEmail('neo@matrix.io')).resolves.toMatchObject({
      passwordHash: 'hashed:Password1',
    });
  });

  it('logs in with valid credentials', async () => {
    const { user } = await auth.register(registration);

    await expect(auth.login({ email: 'neo@matrix.io', password: 'Password1' })).resolves.toEqual({
      user,
      token: `token:${user.id}`,
    });
  });

  it('rejects a wrong password', async () => {
    await auth.register(registration);

    await expect(auth.login({ email: 'neo@matrix.io', password: 'Wrong1234' })).rejects.toThrow(
      new UnauthorizedError('Invalid credentials'),
    );
  });

  it('rejects an unknown email after still comparing a hash', async () => {
    await expect(auth.login({ email: 'nobody@matrix.io', password: 'Password1' })).rejects.toThrow(
      new UnauthorizedError('Invalid credentials'),
    );
    expect(hasher.compare).toHaveBeenCalledWith('Password1', 'hashed:timing-equalizer');
  });
});
