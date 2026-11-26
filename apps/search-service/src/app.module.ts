import { Module } from '@nestjs/common';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { SearchController } from './modules/search/search.controller';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4013),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_search'),
  }),
  process.env,
  'search-service',
);

@Module({
  imports: [
    createLoggerModule('search-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    HealthModule.forService('search-service'),
  ],
  controllers: [SearchController],
})
export class AppModule {}
