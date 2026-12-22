import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { OrderController } from './modules/orders/order.controller';
import { OrderService } from './modules/orders/order.service';
import { Order, OrderSchema } from './modules/orders/order.schema';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4007),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    ORDER_MONGODB_DATABASE: z.string().default('DMarket_orders'),
  }),
  process.env,
  'order-service',
);

@Module({
  imports: [
    createLoggerModule('order-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.ORDER_MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: Order.name, schema: OrderSchema }]),
    HealthModule.forService('order-service'),
  ],
  controllers: [OrderController],
  providers: [OrderService],
})
export class AppModule {}
