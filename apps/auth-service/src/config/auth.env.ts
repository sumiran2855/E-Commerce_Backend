import { baseServiceEnvSchema, validateServiceEnv, z } from '@dmarket/config';

const authEnvSchema = baseServiceEnvSchema.extend({
  PORT: z.coerce.number().int().default(4001),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017'),
  MONGODB_DATABASE: z.string().default('DMarket_auth'),
  JWT_ISSUER: z.string().default('nextcommerce'),
  JWT_AUDIENCE: z.string().default('nextcommerce-api'),
  JWT_PRIVATE_KEY: z.string().optional(),
  JWT_PUBLIC_KEY: z.string().optional(),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().default(7),
});

export type AuthEnv = z.infer<typeof authEnvSchema>;

export function loadAuthEnv(): AuthEnv {
  return validateServiceEnv(authEnvSchema, process.env, 'auth-service');
}
