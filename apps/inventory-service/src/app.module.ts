import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { InventoryController } from './modules/stock/inventory.controller';
import { InventoryItem, InventoryItemSchema } from './modules/stock/inventory.schema';
import { InventoryService } from './modules/stock/inventory.service';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4005),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_inventory'),
  }),
  process.env,
  'inventory-service',
);

@Module({
  imports: [
    createLoggerModule('inventory-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: InventoryItem.name, schema: InventoryItemSchema }]),
    HealthModule.forService('inventory-service'),
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
})
export class AppModule {}
