import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../../../src/core/errors/AppError';
import { JwtTokenService } from '../../../src/core/security/TokenService';

const secret = 's'.repeat(32);

describe('JwtTokenService', () => {
  const tokens = new JwtTokenService(secret, 60);

  it('signs a token whose subject is the user id', () => {
    expect(tokens.verify(tokens.sign('user-1'))).toBe('user-1');
  });

  it.each([
    ['is malformed', 'not-a-token'],
    ['is signed with another secret', new JwtTokenService('o'.repeat(32), 60).sign('user-1')],
    ['has expired', jwt.sign({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) - 1 }, secret)],
    ['has no subject', jwt.sign({}, secret)],
    ['uses an unexpected algorithm', jwt.sign({ sub: 'user-1' }, secret, { algorithm: 'HS512' })],
  ])('rejects a token that %s', (_case, token) => {
    expect(() => tokens.verify(token)).toThrow(UnauthorizedError);
  });
});
