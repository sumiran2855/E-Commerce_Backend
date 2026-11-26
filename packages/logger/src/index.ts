import { DynamicModule } from '@nestjs/common';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import { CORRELATION_ID_HEADER } from '@dmarket/common';

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-internal-service-secret"]',
  'req.body.password',
  'req.body.refreshToken',
  'req.body.otp',
  'req.body.token',
];

export function createLoggerModule(serviceName: string): DynamicModule {
  const isProd = process.env['NODE_ENV'] === 'production';

  return PinoLoggerModule.forRoot({
    pinoHttp: {
      level: isProd ? 'info' : 'debug',
      base: { service: serviceName, env: process.env['NODE_ENV'] ?? 'development' },
      redact: {
        paths: REDACT_PATHS,
        censor: '[REDACTED]',
      },
      transport: isProd
        ? undefined
        : {
            target: 'pino-pretty',
            options: {
              colorize: true,
              singleLine: true,
              translateTime: 'SYS:HH:MM:ss',
              ignore: 'pid,hostname',
            },
          },
      genReqId: (req) => {
        const existing = req.headers[CORRELATION_ID_HEADER];
        return typeof existing === 'string' && existing.length > 0
          ? existing
          : crypto.randomUUID();
      },
    },
  });
}
