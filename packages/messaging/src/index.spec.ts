import { createDomainEvent } from '@dmarket/event-contracts';
import { InMemoryEventBusAdapter } from './index';

describe('InMemoryEventBusAdapter', () => {
  it('delivers events idempotently and moves failing events to DLQ after retries', async () => {
    const bus = new InMemoryEventBusAdapter();
    let count = 0;

    bus.subscribe('user.registered', async () => {
      count += 1;
    });

    const event = createDomainEvent('user.registered', 'auth-service', 'corr-1', {
      userId: 'u-1',
      email: 'buyer@dmarket.in',
      role: 'CUSTOMER',
    });

    await bus.publish(event);
    await bus.publish(event); // duplicate delivery
    expect(count).toBe(1);

    bus.subscribe('order.created', async () => {
      throw new Error('Temporary failure');
    });

    const failingEvent = createDomainEvent('order.created', 'order-service', 'corr-2', {
      orderId: 'o-1',
      orderNumber: 'DM-1001',
      userId: 'u-1',
      totalInPaise: 49900,
    });

    await bus.publish(failingEvent);
    expect(bus.deadLetterQueue).toHaveLength(1);
  });
});
