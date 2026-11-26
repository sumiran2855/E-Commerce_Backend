import { Module } from '@nestjs/common';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { ShippingController } from './modules/shipping/shipping.controller';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4010),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_shipping'),
  }),
  process.env,
  'shipping-service',
);

@Module({
  imports: [
    createLoggerModule('shipping-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    HealthModule.forService('shipping-service'),
  ],
  controllers: [ShippingController],
})
export class AppModule {}
