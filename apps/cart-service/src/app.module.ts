import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { CartController } from './modules/cart/cart.controller';
import { CartService } from './modules/cart/cart.service';
import { Cart, CartSchema } from './modules/cart/cart.schema';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4006),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    CART_MONGODB_DATABASE: z.string().default('DMarket_carts'),
  }),
  process.env,
  'cart-service',
);

@Module({
  imports: [
    createLoggerModule('cart-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.CART_MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: Cart.name, schema: CartSchema }]),
    HealthModule.forService('cart-service'),
  ],
  controllers: [CartController],
  providers: [CartService],
})
export class AppModule {}
