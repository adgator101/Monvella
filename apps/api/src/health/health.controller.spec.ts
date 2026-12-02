import 'reflect-metadata';
import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('HealthController (DI & ESM verification)', () => {
  it('injects HealthService and PrismaService via NestJS constructor DI', async () => {
    const mockPrisma = {
      ping: jest.fn<() => Promise<boolean>>().mockResolvedValue(true),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    const controller = moduleRef.get(HealthController);
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('monvella-api');
    expect(result.database).toBe('connected');
    expect(result.dependencyInjection).toBe('verified');
    expect(mockPrisma.ping).toHaveBeenCalledTimes(1);
  });
});
