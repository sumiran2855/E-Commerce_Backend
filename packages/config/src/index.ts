import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

let envLoaded = false;

function loadRootEnvIfPresent(): void {
  if (envLoaded) {
    return;
  }
  envLoaded = true;

  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
  ];

  for (const envPath of candidates) {
    if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(envPath);
      break;
    }
  }
}

export const baseServiceEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535),
  MONGODB_URI: z.string().min(1).optional(),
  MONGODB_DATABASE: z.string().min(1).optional(),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  RABBITMQ_URL: z.string().min(1).optional(),
  RABBITMQ_EXCHANGE: z.string().min(1).default('dmarket.events'),
  INTERNAL_SERVICE_SECRET: z
    .string()
    .min(12)
    .default('dev-internal-service-secret-change-in-prod'),
});

export type BaseServiceEnv = z.infer<typeof baseServiceEnvSchema>;

export function validateServiceEnv<T extends z.ZodTypeAny>(
  schema: T,
  env: Record<string, string | undefined>,
  serviceName: string,
): z.infer<T> {
  loadRootEnvIfPresent();
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`[${serviceName}] Environment validation failed: ${issues}`);
  }
  return parsed.data;
}

export { z };
