import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { GatewayController } from './proxy/gateway.controller';
import { GatewayProxyService } from './proxy/gateway-proxy.service';

@Module({
  imports: [
    createLoggerModule('api-gateway'),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    HealthModule.forService('api-gateway'),
  ],
  controllers: [GatewayController],
  providers: [
    GatewayProxyService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
