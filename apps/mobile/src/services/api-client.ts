import type { HealthResponse } from '@monvella/contracts';

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api';

export function getApiBaseUrl(): string {
  return process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_BASE_URL;
}

export async function fetchApiHealth(): Promise<HealthResponse> {
  const response = await fetch(`${getApiBaseUrl()}/health`);
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }
  return (await response.json()) as HealthResponse;
}
