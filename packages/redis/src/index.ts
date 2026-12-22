import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type DynamicModule,
  type OnModuleDestroy,
} from '@nestjs/common';
import Redis from 'ioredis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export interface RedisModuleOptions {
  host: string;
  port: number;
  password?: string;
  keyPrefix?: string;
  lazyConnect?: boolean;
}

export interface RateLimitCounterResult {
  totalHits: number;
  timeToExpireMs: number;
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  getClient(): Redis {
    return this.client;
  }

  async ping(): Promise<string> {
    return this.client.ping();
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(key, value, 'EX', ttlSeconds);
      return;
    }
    await this.client.set(key, value);
  }

  async del(key: string): Promise<number> {
    return this.client.del(key);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  }

  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await this.set(key, JSON.stringify(value), ttlSeconds);
  }

  /**
   * Atomically increments a rate-limit/counter key and applies TTL on first hit.
   */
  async incrWithTtl(key: string, ttlMs: number): Promise<RateLimitCounterResult> {
    const totalHits = await this.client.incr(key);
    if (totalHits === 1) {
      await this.client.pexpire(key, ttlMs);
    }
    const pttl = await this.client.pttl(key);
    return {
      totalHits,
      timeToExpireMs: pttl > 0 ? pttl : ttlMs,
    };
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit();
    } catch (error) {
      this.logger.warn('Failed to close Redis connection cleanly', error);
    }
  }
}

@Global()
@Module({})
export class RedisModule {
  static forRoot(options: RedisModuleOptions): DynamicModule {
    const client = new Redis({
      host: options.host,
      port: options.port,
      password: options.password || undefined,
      keyPrefix: options.keyPrefix,
      lazyConnect: options.lazyConnect ?? false,
      maxRetriesPerRequest: 3,
    });

    client.on('error', (err: Error) => {
      Logger.warn(`Redis error (${options.host}:${options.port}): ${err.message}`, RedisModule.name);
    });

    return {
      module: RedisModule,
      providers: [
        {
          provide: REDIS_CLIENT,
          useValue: client,
        },
        RedisService,
      ],
      exports: [REDIS_CLIENT, RedisService],
    };
  }
}
