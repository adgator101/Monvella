import type { HealthResponse } from '@monvella/contracts';
import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/auth/public.decorator.js';
import { HealthService } from './health.service.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Check API health, dependency injection, and PostgreSQL connectivity',
  })
  @ApiOkResponse({
    description: 'API and database health status',
  })
  check(): Promise<HealthResponse> {
    return this.healthService.check();
  }
}
