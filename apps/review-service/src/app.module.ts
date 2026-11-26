import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { ReviewController } from './modules/reviews/review.controller';
import { Review, ReviewSchema } from './modules/reviews/review.schema';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4012),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_reviews'),
  }),
  process.env,
  'review-service',
);

@Module({
  imports: [
    createLoggerModule('review-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: Review.name, schema: ReviewSchema }]),
    HealthModule.forService('review-service'),
  ],
  controllers: [ReviewController],
})
export class AppModule {}
