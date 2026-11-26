import { Module } from '@nestjs/common';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { PromotionController } from './modules/promotions/promotion.controller';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4009),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_promotions'),
  }),
  process.env,
  'promotion-service',
);

@Module({
  imports: [
    createLoggerModule('promotion-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    HealthModule.forService('promotion-service'),
  ],
  controllers: [PromotionController],
})
export class AppModule {}
