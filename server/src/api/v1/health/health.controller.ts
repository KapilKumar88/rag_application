import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '../../../guard/decorators/public.decorator';
import { HealthService, type HealthResponse } from './health.service';

@Public()
@ApiTags('Health')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check backend dependency health' })
  @ApiOkResponse({
    description: 'Health status returned',
    schema: {
      type: 'object',
      required: ['status', 'checkedAt', 'checks'],
      properties: {
        status: { type: 'string', enum: ['ok', 'degraded'] },
        checkedAt: { type: 'string', format: 'date-time' },
        checks: {
          type: 'array',
          items: {
            type: 'object',
            required: ['name', 'status', 'latencyMs'],
            properties: {
              name: {
                type: 'string',
                enum: ['database', 'qdrant', 'redis', 'llm', 'embedding'],
              },
              status: { type: 'string', enum: ['ok', 'degraded'] },
              latencyMs: { type: 'number' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
  })
  check(): Promise<HealthResponse> {
    return this.healthService.check();
  }
}
