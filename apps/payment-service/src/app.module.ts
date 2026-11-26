import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { PaymentController } from './modules/payments/payment.controller';
import { PaymentRecord, PaymentRecordSchema } from './modules/payments/payment.schema';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4008),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_payments'),
  }),
  process.env,
  'payment-service',
);

@Module({
  imports: [
    createLoggerModule('payment-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: PaymentRecord.name, schema: PaymentRecordSchema }]),
    HealthModule.forService('payment-service'),
  ],
  controllers: [PaymentController],
})
export class AppModule {}
