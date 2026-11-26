import { Module } from '@nestjs/common';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { NotificationController } from './modules/notifications/notification.controller';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4011),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_notifications'),
  }),
  process.env,
  'notification-service',
);

@Module({
  imports: [
    createLoggerModule('notification-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    HealthModule.forService('notification-service'),
  ],
  controllers: [NotificationController],
})
export class AppModule {}
