import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { CouponController } from './modules/coupons/coupon.controller';
import {
  Coupon,
  CouponRedemption,
  CouponRedemptionSchema,
  CouponSchema,
  CouponUserUsage,
  CouponUserUsageSchema,
} from './modules/coupons/coupon.schema';
import { CouponService } from './modules/coupons/coupon.service';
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
    MongooseModule.forFeature([
      { name: Coupon.name, schema: CouponSchema },
      { name: CouponUserUsage.name, schema: CouponUserUsageSchema },
      { name: CouponRedemption.name, schema: CouponRedemptionSchema },
    ]),
    HealthModule.forService('promotion-service'),
  ],
  controllers: [PromotionController, CouponController],
  providers: [CouponService],
  exports: [CouponService],
})
export class AppModule {}
