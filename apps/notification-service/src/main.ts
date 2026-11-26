import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { GlobalHttpExceptionFilter } from '@dmarket/common';
import { CorrelationIdInterceptor } from '@dmarket/observability';
import { createGlobalValidationPipe } from '@dmarket/validation';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useGlobalPipes(createGlobalValidationPipe());
  app.useGlobalFilters(new GlobalHttpExceptionFilter());
  app.useGlobalInterceptors(new CorrelationIdInterceptor());
  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('DMarket Notification Service').setVersion('1.0').build(),
    ),
  );
  await app.listen(Number(process.env['PORT'] ?? 4011));
}
void bootstrap();
