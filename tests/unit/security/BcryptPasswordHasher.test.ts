import { BcryptPasswordHasher } from '../../../src/core/security/PasswordHasher';

describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher(4);

  it('produces a hash that matches only the original password', async () => {
    const hash = await hasher.hash('Secret123');

    expect(hash).not.toBe('Secret123');
    await expect(hasher.compare('Secret123', hash)).resolves.toBe(true);
    await expect(hasher.compare('Secret124', hash)).resolves.toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hasher.hash('Secret123')).not.toBe(await hasher.hash('Secret123'));
  });
});
