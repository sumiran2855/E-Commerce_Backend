import { Module } from '@nestjs/common';
import { createDatabaseModule } from '@dmarket/database';
import { createLoggerModule } from '@dmarket/logger';
import { HealthModule } from '@dmarket/observability';
import { loadAuthEnv } from './config/auth.env';
import { AuthenticationModule } from './modules/authentication/authentication.module';

const env = loadAuthEnv();

@Module({
  imports: [
    createLoggerModule('auth-service'),
    createDatabaseModule({ uri: env.MONGODB_URI, dbName: env.MONGODB_DATABASE }),
    HealthModule.forService('auth-service'),
    AuthenticationModule,
  ],
})
export class AppModule {}
