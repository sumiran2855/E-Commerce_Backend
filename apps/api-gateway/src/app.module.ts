import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { RedisModule, RedisService } from '@dmarket/redis';
import { loadGatewayEnv } from './config/gateway.env';
import { RedisThrottlerStorage } from './config/redis-throttler.storage';
import { GatewayController } from './proxy/gateway.controller';
import { GatewayProxyService } from './proxy/gateway-proxy.service';

const env = loadGatewayEnv();

@Module({
  imports: [
    createLoggerModule('api-gateway'),
    RedisModule.forRoot({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD,
      lazyConnect: env.NODE_ENV === 'test',
    }),
    ThrottlerModule.forRootAsync({
      inject: [RedisService],
      useFactory: (redisService: RedisService) => ({
        throttlers: [
          {
            ttl: 60_000,
            limit: 120,
          },
        ],
        storage: new RedisThrottlerStorage(redisService),
      }),
    }),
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
