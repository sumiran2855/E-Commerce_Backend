import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CORRELATION_ID_HEADER, DomainException, type ApiErrorResponse } from './responses';

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let code = 'INTERNAL_ERROR';
    let details: unknown[] = [];

    if (exception instanceof DomainException) {
      status = exception.statusCode;
      message = exception.message;
      code = exception.code;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const body = res as Record<string, unknown>;
        message = Array.isArray(body['message'])
          ? 'Validation failed'
          : String(body['message'] ?? exception.message);
        if (Array.isArray(body['message'])) {
          details = body['message'];
          code = 'VALIDATION_ERROR';
        } else if (body['error']) {
          code = String(body['error']).toUpperCase().replace(/\s+/g, '_');
        }
      }
    }

    const correlationId = request.headers[CORRELATION_ID_HEADER];
    const payload: ApiErrorResponse = {
      success: false,
      message,
      error: { code, details },
      timestamp: new Date().toISOString(),
      path: request.url,
      correlationId: typeof correlationId === 'string' ? correlationId : undefined,
    };

    response.status(status).json(payload);
  }
}
