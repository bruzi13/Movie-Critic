import { Config } from '../../../src/config/Config';

const validEnv = { MONGO_URI: 'mongodb://localhost:27017/test', JWT_SECRET: 'x'.repeat(32) };

describe('Config', () => {
  it('applies defaults to optional values', () => {
    const config = new Config(validEnv);

    expect(config.get('NODE_ENV')).toBe('development');
    expect(config.get('PORT')).toBe(3000);
    expect(config.get('JWT_TTL_SECONDS')).toBe(3600);
    expect(config.get('BCRYPT_ROUNDS')).toBe(12);
    expect(config.get('AUTH_RATE_LIMIT')).toBe(20);
  });

  it('coerces numeric values', () => {
    const config = new Config({ ...validEnv, PORT: '8080', BCRYPT_ROUNDS: '10' });

    expect(config.get('PORT')).toBe(8080);
    expect(config.get('BCRYPT_ROUNDS')).toBe(10);
  });

  it.each([
    ['MONGO_URI is missing', { JWT_SECRET: validEnv.JWT_SECRET }],
    ['MONGO_URI is not a mongodb uri', { ...validEnv, MONGO_URI: 'http://localhost' }],
    ['JWT_SECRET is shorter than 32 chars', { ...validEnv, JWT_SECRET: 'short' }],
    ['PORT is not a number', { ...validEnv, PORT: 'abc' }],
    ['NODE_ENV is unknown', { ...validEnv, NODE_ENV: 'staging' }],
  ])('throws when %s', (_case, env) => {
    expect(() => new Config(env)).toThrow(/Invalid environment configuration/);
  });
});
