export interface AppEnvironmentConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  corsOrigin: string;
}

export function validateEnvironment(
  env: Record<string, unknown>,
): Record<string, unknown> {
  const databaseUrl = env.DATABASE_URL;
  if (typeof databaseUrl !== 'string' || databaseUrl.trim().length === 0) {
    throw new Error('DATABASE_URL environment variable is required.');
  }

  const rawPort = env.PORT;
  if (rawPort !== undefined && rawPort !== '') {
    const parsed = Number(rawPort);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
      throw new Error(`Invalid PORT environment variable: ${String(rawPort)}`);
    }
  }

  return env;
}
