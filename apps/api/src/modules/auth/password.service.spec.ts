import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes a password with argon2id and verifies matching passwords', async () => {
    const hash = await service.hashPassword('MySecretPass123!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain('MySecretPass123!');

    await expect(
      service.verifyPassword('MySecretPass123!', hash),
    ).resolves.toBe(true);
    await expect(
      service.verifyPassword('WrongPassword123!', hash),
    ).resolves.toBe(false);
  });

  it('produces distinct salted hashes for identical passwords', async () => {
    const hash1 = await service.hashPassword('SamePassword1!');
    const hash2 = await service.hashPassword('SamePassword1!');
    expect(hash1).not.toBe(hash2);
  });

  it('returns false for malformed or non-argon2id stored hashes', async () => {
    await expect(service.verifyPassword('anything', 'invalid')).resolves.toBe(
      false,
    );
    await expect(
      service.verifyPassword('anything', '$argon2id$malformed'),
    ).resolves.toBe(false);
  });
});
