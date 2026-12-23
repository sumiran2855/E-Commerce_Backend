import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { CORRELATION_ID_HEADER, INTERNAL_SERVICE_HEADER } from '@dmarket/common';
import { loadGatewayEnv } from '../config/gateway.env';

@Injectable()
export class GatewayProxyService {
  private readonly env = loadGatewayEnv();

  private readonly routeTable: Array<{ prefix: string; target: string }> = [
    { prefix: '/api/v1/auth', target: this.env.AUTH_SERVICE_URL },
    { prefix: '/api/v1/users', target: this.env.USER_SERVICE_URL },
    { prefix: '/api/v1/sellers', target: this.env.SELLER_SERVICE_URL },
    { prefix: '/api/v1/products', target: this.env.CATALOG_SERVICE_URL },
    { prefix: '/api/v1/categories', target: this.env.CATALOG_SERVICE_URL },
    { prefix: '/api/v1/inventory', target: this.env.INVENTORY_SERVICE_URL },
    { prefix: '/api/v1/cart', target: this.env.CART_SERVICE_URL },
    { prefix: '/api/v1/orders', target: this.env.ORDER_SERVICE_URL },
    { prefix: '/api/v1/payments', target: this.env.PAYMENT_SERVICE_URL },
    { prefix: '/api/v1/promotions', target: this.env.PROMOTION_SERVICE_URL },
    { prefix: '/api/v1/coupons', target: this.env.PROMOTION_SERVICE_URL },
    { prefix: '/api/v1/shipping', target: this.env.SHIPPING_SERVICE_URL },
    { prefix: '/api/v1/notifications', target: this.env.NOTIFICATION_SERVICE_URL },
    { prefix: '/api/v1/reviews', target: this.env.REVIEW_SERVICE_URL },
    { prefix: '/api/v1/search', target: this.env.SEARCH_SERVICE_URL },
    { prefix: '/api/v1/media', target: this.env.MEDIA_SERVICE_URL },
  ];

  resolveTarget(path: string): string | undefined {
    const match = this.routeTable.find((entry) => path.startsWith(entry.prefix));
    return match?.target;
  }

  async forward(req: Request, res: Response): Promise<void> {
    const targetBase = this.resolveTarget(req.originalUrl);
    if (!targetBase) {
      res.status(404).json({
        success: false,
        message: 'Route not found',
        error: { code: 'NOT_FOUND', details: [] },
        timestamp: new Date().toISOString(),
        path: req.originalUrl,
      });
      return;
    }

    const targetUrl = `${targetBase}${req.originalUrl}`;
    const correlationId = String(req.headers[CORRELATION_ID_HEADER] ?? crypto.randomUUID());

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      [CORRELATION_ID_HEADER]: correlationId,
      [INTERNAL_SERVICE_HEADER]: this.env.INTERNAL_SERVICE_SECRET,
    };
    if (req.headers.authorization) {
      headers['authorization'] = req.headers.authorization;
    }
    if (req.headers.cookie) {
      headers['cookie'] = req.headers.cookie;
    }
    if (req.headers['x-guest-session-id']) {
      headers['x-guest-session-id'] = String(req.headers['x-guest-session-id']);
    }

    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        body:
          req.method !== 'GET' && req.method !== 'HEAD' && req.body
            ? JSON.stringify(req.body)
            : undefined,
        signal: AbortSignal.timeout(10_000),
      });

      const contentType = upstream.headers.get('content-type') ?? 'application/json';
      const bodyText = await upstream.text();

      const setCookie = upstream.headers.get('set-cookie');
      if (setCookie) {
        res.setHeader('set-cookie', setCookie);
      }

      res.status(upstream.status).type(contentType).send(bodyText);
    } catch {
      throw new ServiceUnavailableException('Upstream microservice unavailable');
    }
  }
}
