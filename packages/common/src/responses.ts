export const CORRELATION_ID_HEADER = 'x-correlation-id';
export const REQUEST_ID_HEADER = 'x-request-id';
export const INTERNAL_SERVICE_HEADER = 'x-internal-service-secret';

export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error: {
    code: string;
    details: unknown[];
  };
  timestamp: string;
  path: string;
  correlationId?: string;
}

export function createSuccessResponse<T>(
  data: T,
  message = 'Request completed successfully',
  meta?: ApiMeta,
): ApiSuccessResponse<T> {
  return meta ? { success: true, message, data, meta } : { success: true, message, data };
}

export class DomainException extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 400,
    public readonly details: unknown[] = [],
  ) {
    super(message);
    this.name = 'DomainException';
  }
}
