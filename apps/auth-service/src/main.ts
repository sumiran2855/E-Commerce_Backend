import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { GlobalHttpExceptionFilter } from '@dmarket/common';
import { CorrelationIdInterceptor } from '@dmarket/observability';
import { createGlobalValidationPipe } from '@dmarket/validation';
import { AppModule } from './app.module';
import { loadAuthEnv } from './config/auth.env';

async function bootstrap() {
  const env = loadAuthEnv();
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.use(cookieParser());
  app.useGlobalPipes(createGlobalValidationPipe());
  app.useGlobalFilters(new GlobalHttpExceptionFilter());
  app.useGlobalInterceptors(new CorrelationIdInterceptor());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('DMarket Auth Service')
    .setDescription('Centralized identity, Argon2id credentials, RS256 JWTs, and session rotation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  await app.listen(env.PORT);
}

void bootstrap();
