import { Logger } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';
import type { RedisService } from '@dmarket/redis';

export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);

  constructor(private readonly redisService: RedisService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const redisKey = `ratelimit:${throttlerName}:${key}`;
    try {
      const { totalHits, timeToExpireMs } = await this.redisService.incrWithTtl(redisKey, ttl);
      const isBlocked = totalHits > limit;
      return {
        totalHits,
        timeToExpire: Math.ceil(timeToExpireMs / 1000),
        isBlocked,
        timeToBlockExpire: isBlocked ? Math.ceil((blockDuration || timeToExpireMs) / 1000) : 0,
      };
    } catch (error) {
      this.logger.warn(`Redis throttler fallback for ${redisKey}: ${(error as Error).message}`);
      return {
        totalHits: 1,
        timeToExpire: Math.ceil(ttl / 1000),
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }
  }
}
