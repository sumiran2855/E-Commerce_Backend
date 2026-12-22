import type Redis from 'ioredis';
import { REDIS_CLIENT, RedisModule, RedisService } from './index';

describe('RedisService', () => {
  it('gets, sets with TTL, and increments rate-limit counters', async () => {
    const store = new Map<string, string>();
    const mockClient = {
      ping: jest.fn().mockResolvedValue('PONG'),
      get: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
      set: jest.fn((key: string, val: string) => {
        store.set(key, val);
        return Promise.resolve('OK');
      }),
      del: jest.fn((key: string) => Promise.resolve(store.delete(key) ? 1 : 0)),
      incr: jest.fn((key: string) => {
        const next = Number(store.get(key) ?? '0') + 1;
        store.set(key, String(next));
        return Promise.resolve(next);
      }),
      pexpire: jest.fn().mockResolvedValue(1),
      pttl: jest.fn().mockResolvedValue(60_000),
      quit: jest.fn().mockResolvedValue('OK'),
    } as unknown as Redis;

    const service = new RedisService(mockClient);

    expect(await service.ping()).toBe('PONG');
    await service.setJson('session:1', { userId: 'u-1' }, 60);
    expect(await service.getJson<{ userId: string }>('session:1')).toEqual({ userId: 'u-1' });

    const first = await service.incrWithTtl('rl:ip-1', 60_000);
    const second = await service.incrWithTtl('rl:ip-1', 60_000);
    expect(first).toEqual({ totalHits: 1, timeToExpireMs: 60_000 });
    expect(second).toEqual({ totalHits: 2, timeToExpireMs: 60_000 });

    await service.onModuleDestroy();
    expect(mockClient.quit).toHaveBeenCalledTimes(1);
  });

  it('registers REDIS_CLIENT and RedisService in RedisModule.forRoot', () => {
    const dynamicModule = RedisModule.forRoot({
      host: 'localhost',
      port: 6379,
      lazyConnect: true,
    });

    const clientProvider = dynamicModule.providers?.find(
      (p) => typeof p === 'object' && 'provide' in p && p.provide === REDIS_CLIENT,
    );
    expect(clientProvider).toBeDefined();
    expect(dynamicModule.exports).toContain(REDIS_CLIENT);
    expect(dynamicModule.exports).toContain(RedisService);
  });
});
