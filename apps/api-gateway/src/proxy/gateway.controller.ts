import { All, Controller, Get, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { createSuccessResponse } from '@dmarket/common';
import { GatewayProxyService } from './gateway-proxy.service';

@ApiTags('Gateway')
@Controller()
export class GatewayController {
  constructor(private readonly proxyService: GatewayProxyService) {}

  @Get('api/v1/status')
  @ApiOperation({ summary: 'Get API Gateway status and service directory' })
  status() {
    return createSuccessResponse({
      gateway: 'api-gateway',
      version: 'v1',
      status: 'operational',
    });
  }

  @All('api/v1/*path')
  async proxyAll(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.proxyService.forward(req, res);
  }
}
