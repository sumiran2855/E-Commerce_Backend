import {
  CallHandler,
  Controller,
  ExecutionContext,
  Get,
  Inject,
  Injectable,
  Module,
  NestInterceptor,
  Optional,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { CORRELATION_ID_HEADER } from '@dmarket/common';

export interface ReadinessChecker {
  check(): Promise<{ ok: boolean; details?: Record<string, string> }>;
}

export const READINESS_CHECKER = Symbol('READINESS_CHECKER');
export const SERVICE_NAME_TOKEN = Symbol('SERVICE_NAME_TOKEN');

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const existing = req.headers[CORRELATION_ID_HEADER];
    const correlationId =
      typeof existing === 'string' && existing.length > 0 ? existing : crypto.randomUUID();

    req.headers[CORRELATION_ID_HEADER] = correlationId;
    res.setHeader(CORRELATION_ID_HEADER, correlationId);

    return next.handle();
  }
}

@Controller('health')
export class HealthController {
  constructor(
    @Optional() @Inject(SERVICE_NAME_TOKEN) private readonly serviceName = 'dmarket-service',
    @Optional() @Inject(READINESS_CHECKER) private readonly checker?: ReadinessChecker,
  ) {}

  @Get('live')
  live() {
    return {
      status: 'ok',
      service: this.serviceName,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async ready() {
    const checkResult = this.checker ? await this.checker.check() : { ok: true };
    return {
      status: checkResult.ok ? 'ready' : 'degraded',
      service: this.serviceName,
      details: checkResult.details ?? {},
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  controllers: [HealthController],
})
export class HealthModule {
  static forService(serviceName: string, checker?: ReadinessChecker) {
    return {
      module: HealthModule,
      providers: [
        { provide: SERVICE_NAME_TOKEN, useValue: serviceName },
        ...(checker ? [{ provide: READINESS_CHECKER, useValue: checker }] : []),
      ],
      controllers: [HealthController],
    };
  }
}
