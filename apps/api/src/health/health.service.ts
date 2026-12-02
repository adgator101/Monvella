import type { HealthResponse } from '@monvella/contracts';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    let databaseConnected = false;

    try {
      databaseConnected = await this.prisma.ping();
    } catch {
      databaseConnected = false;
    }

    return {
      status: databaseConnected ? 'ok' : 'degraded',
      service: 'monvella-api',
      database: databaseConnected ? 'connected' : 'disconnected',
      dependencyInjection: 'verified',
      timestamp: new Date().toISOString(),
    };
  }
}
