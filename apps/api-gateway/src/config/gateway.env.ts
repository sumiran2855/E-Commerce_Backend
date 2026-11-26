import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';

const gatewayEnvSchema = baseServiceEnvSchema.extend({
  PORT: z.coerce.number().int().default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:3001,http://localhost:3002'),
  AUTH_SERVICE_URL: z.string().url().default('http://localhost:4001'),
  USER_SERVICE_URL: z.string().url().default('http://localhost:4002'),
  SELLER_SERVICE_URL: z.string().url().default('http://localhost:4003'),
  CATALOG_SERVICE_URL: z.string().url().default('http://localhost:4004'),
  INVENTORY_SERVICE_URL: z.string().url().default('http://localhost:4005'),
  CART_SERVICE_URL: z.string().url().default('http://localhost:4006'),
  ORDER_SERVICE_URL: z.string().url().default('http://localhost:4007'),
  PAYMENT_SERVICE_URL: z.string().url().default('http://localhost:4008'),
  PROMOTION_SERVICE_URL: z.string().url().default('http://localhost:4009'),
  SHIPPING_SERVICE_URL: z.string().url().default('http://localhost:4010'),
  NOTIFICATION_SERVICE_URL: z.string().url().default('http://localhost:4011'),
  REVIEW_SERVICE_URL: z.string().url().default('http://localhost:4012'),
  SEARCH_SERVICE_URL: z.string().url().default('http://localhost:4013'),
  MEDIA_SERVICE_URL: z.string().url().default('http://localhost:4014'),
});

export type GatewayEnv = z.infer<typeof gatewayEnvSchema>;

export function loadGatewayEnv(): GatewayEnv {
  return validateServiceEnv(gatewayEnvSchema, process.env, 'api-gateway');
}
