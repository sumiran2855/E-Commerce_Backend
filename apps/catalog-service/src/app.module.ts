import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { CatalogController } from './modules/products/catalog.controller';
import { Product, ProductSchema } from './modules/products/schemas/product.schema';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4004),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_catalog'),
  }),
  process.env,
  'catalog-service',
);

@Module({
  imports: [
    createLoggerModule('catalog-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }]),
    HealthModule.forService('catalog-service'),
  ],
  controllers: [CatalogController],
})
export class AppModule {}
