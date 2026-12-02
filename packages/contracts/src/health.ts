export type HealthCheckStatus = 'ok' | 'degraded';

export interface HealthResponse {
  status: HealthCheckStatus;
  service: string;
  database: 'connected' | 'disconnected';
  dependencyInjection: 'verified';
  timestamp: string;
}
