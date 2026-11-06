import { Controller, Get, Req, Res } from '@nestjs/common';
import { HealthService } from './health.service';
import { Request, Response } from 'express';

@Controller('')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}
  // 进程健康检查接口，k8s会定时调用
  @Get('/health/check-status')
  healthCheckCheckStatus(@Req() req: Request, @Res() res: Response) {
    return this.healthService.healthCheck(req, res);
  }

  @Get('/manage/discovery/heartbeat')
  healthCheckHeartbeat(@Req() req: Request, @Res() res: Response) {
    return this.healthService.healthCheck(req, res);
  }

  @Get('/actuator/health')
  healthCheckActuator(@Req() req: Request, @Res() res: Response) {
    return this.healthService.healthCheck(req, res);
  }
}
