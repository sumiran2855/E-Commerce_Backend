import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { UserProfile, UserProfileSchema } from './modules/profile/schemas/user-profile.schema';
import { UserController } from './modules/profile/user.controller';
import { UserService } from './modules/profile/user.service';

const env = validateServiceEnv(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().default(4002),
    MONGODB_URI: z.string().default('mongodb://localhost:27017'),
    MONGODB_DATABASE: z.string().default('DMarket_users'),
  }),
  process.env,
  'user-service',
);

@Module({
  imports: [
    createLoggerModule('user-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    MongooseModule.forFeature([{ name: UserProfile.name, schema: UserProfileSchema }]),
    HealthModule.forService('user-service'),
  ],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class AppModule {}
