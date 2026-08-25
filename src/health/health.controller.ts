import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';

import { HealthService } from './health.service';

@Controller()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('healthcheck')
  healthcheck() {
    return this.healthService.healthcheck();
  }

  @Get('status')
  async status(@Res({ passthrough: true }) response: Response) {
    const status = await this.healthService.status();
    response.status(status.status === 'ok' ? 200 : 503);

    return status;
  }
}
