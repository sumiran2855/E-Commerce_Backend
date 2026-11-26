import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import {
  SellerProfile,
  SellerProfileSchema,
} from './modules/onboarding/schemas/seller-profile.schema';
import { SellerController } from './modules/onboarding/seller.controller';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4003),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_sellers'),
  }),
  process.env,
  'seller-service',
);

@Module({
  imports: [
    createLoggerModule('seller-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: SellerProfile.name, schema: SellerProfileSchema }]),
    HealthModule.forService('seller-service'),
  ],
  controllers: [SellerController],
})
export class AppModule {}
