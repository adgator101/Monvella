export interface AppEnvironmentConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  corsOrigin: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessExpiresInSeconds: number;
  refreshTokenTtlDays: number;
}

function validatePositiveInt(
  raw: unknown,
  name: string,
  max?: number,
): void {
  if (raw === undefined || raw === '') {
    return;
  }
  const parsed = Number(raw);
  if (
    !Number.isInteger(parsed) ||
    parsed <= 0 ||
    (max !== undefined && parsed > max)
  ) {
    throw new Error(`Invalid ${name} environment variable: ${String(raw)}`);
  }
}

function validateSecret(env: Record<string, unknown>, name: string): void {
  const value = env[name];
  if (typeof value !== 'string' || value.trim().length < 32) {
    throw new Error(
      `${name} environment variable is required and must be at least 32 characters.`,
    );
  }
}

export function validateEnvironment(
  env: Record<string, unknown>,
): Record<string, unknown> {
  const databaseUrl = env.DATABASE_URL;
  if (typeof databaseUrl !== 'string' || databaseUrl.trim().length === 0) {
    throw new Error('DATABASE_URL environment variable is required.');
  }

  validateSecret(env, 'JWT_ACCESS_SECRET');
  validateSecret(env, 'JWT_REFRESH_SECRET');

  validatePositiveInt(env.PORT, 'PORT', 65535);
  validatePositiveInt(
    env.JWT_ACCESS_EXPIRES_IN_SECONDS,
    'JWT_ACCESS_EXPIRES_IN_SECONDS',
  );
  validatePositiveInt(env.REFRESH_TOKEN_TTL_DAYS, 'REFRESH_TOKEN_TTL_DAYS');

  return env;
}
