import argon2 from 'argon2';

const ARGON2ID_PREFIX = '$argon2id$';

/** Hashes a secret value using Argon2id with a random per-value salt. */
export async function hashArgon2id(value: string): Promise<string> {
  return argon2.hash(value, {
    type: argon2.argon2id,
  });
}

/** Verifies a plaintext value against an Argon2id hash in constant time. */
export async function verifyArgon2id(
  value: string,
  storedHash: string,
): Promise<boolean> {
  if (!storedHash.startsWith(ARGON2ID_PREFIX)) {
    return false;
  }

  try {
    return await argon2.verify(storedHash, value);
  } catch {
    return false;
  }
}
