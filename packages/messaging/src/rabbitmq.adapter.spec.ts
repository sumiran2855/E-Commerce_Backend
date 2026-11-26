import { createDomainEvent } from '@dmarket/event-contracts';
import type { ConsumeMessage } from 'amqplib';
import {
  EVENT_PUBLISHER,
  InMemoryEventBusAdapter,
  MessagingModule,
  RabbitMqEventBus,
} from './index';

type ConsumeCallback = (msg: ConsumeMessage | null) => void;

const mockChannel = {
  prefetch: jest.fn().mockResolvedValue(undefined),
  assertExchange: jest.fn().mockResolvedValue(undefined),
  assertQueue: jest.fn().mockResolvedValue(undefined),
  bindQueue: jest.fn().mockResolvedValue(undefined),
  publish: jest.fn().mockReturnValue(true),
  sendToQueue: jest.fn().mockReturnValue(true),
  consume: jest.fn(),
  ack: jest.fn(),
  nack: jest.fn(),
  close: jest.fn().mockResolvedValue(undefined),
};

const mockConnection = {
  createChannel: jest.fn().mockResolvedValue(mockChannel),
  close: jest.fn().mockResolvedValue(undefined),
};

jest.mock('amqplib', () => ({
  __esModule: true,
  default: {
    connect: jest.fn().mockImplementation(() => Promise.resolve(mockConnection)),
  },
}));

describe('RabbitMqEventBus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asserts topic exchange, DLX, DLQ, and durable service queue on connect', async () => {
    const bus = new RabbitMqEventBus({
      url: 'amqp://localhost:5672',
      serviceName: 'order-service',
      exchange: 'dmarket.events',
    });

    await bus.connect();

    expect(mockChannel.assertExchange).toHaveBeenCalledWith('dmarket.events', 'topic', {
      durable: true,
    });
    expect(mockChannel.assertExchange).toHaveBeenCalledWith('dmarket.events.dlx', 'topic', {
      durable: true,
    });
    expect(mockChannel.assertQueue).toHaveBeenCalledWith('order-service.events.dlq', {
      durable: true,
    });
    expect(mockChannel.assertQueue).toHaveBeenCalledWith('order-service.events', {
      durable: true,
      arguments: { 'x-dead-letter-exchange': 'dmarket.events.dlx' },
    });

    await bus.close();
  });

  it('publishes persistent domain events with routing key and correlation metadata', async () => {
    const bus = new RabbitMqEventBus({
      url: 'amqp://localhost:5672',
      serviceName: 'auth-service',
    });

    const event = createDomainEvent('user.registered', 'auth-service', 'corr-123', {
      userId: 'u-1',
      email: 'buyer@dmarket.in',
      role: 'CUSTOMER',
    });

    await bus.publish(event);

    expect(mockChannel.publish).toHaveBeenCalledWith(
      'dmarket.events',
      'user.registered',
      expect.any(Buffer),
      expect.objectContaining({
        persistent: true,
        contentType: 'application/json',
        messageId: event.eventId,
        correlationId: 'corr-123',
      }),
    );

    await bus.close();
  });

  it('consumes events idempotently, retries failures, and nacks to DLQ after maxRetries', async () => {
    let consumerCallback: ConsumeCallback | undefined;
    mockChannel.consume.mockImplementation((_queue: string, cb: ConsumeCallback) => {
      consumerCallback = cb;
      return Promise.resolve({ consumerTag: 'tag-1' });
    });

    const bus = new RabbitMqEventBus({
      url: 'amqp://localhost:5672',
      serviceName: 'notification-service',
      maxRetries: 2,
    });

    let handledCount = 0;
    bus.subscribe('user.registered', async () => {
      handledCount += 1;
    });
    bus.subscribe('order.created', async () => {
      throw new Error('Downstream timeout');
    });

    await bus.connect();

    const userEvent = createDomainEvent('user.registered', 'auth-service', 'corr-1', {
      userId: 'u-1',
      email: 'buyer@dmarket.in',
      role: 'CUSTOMER',
    });
    const okMsg = {
      content: Buffer.from(JSON.stringify(userEvent)),
      properties: { headers: {} },
    } as unknown as ConsumeMessage;

    consumerCallback?.(okMsg);
    await new Promise((r) => setTimeout(r, 10));
    consumerCallback?.(okMsg); // duplicate eventId
    await new Promise((r) => setTimeout(r, 10));

    expect(handledCount).toBe(1);
    expect(mockChannel.ack).toHaveBeenCalledTimes(2);

    const orderEvent = createDomainEvent('order.created', 'order-service', 'corr-2', {
      orderId: 'o-1',
      orderNumber: 'DM-1001',
      userId: 'u-1',
      totalInPaise: 5000,
    });

    // Retryable failure (retry count 0 < maxRetries 2)
    consumerCallback?.({
      content: Buffer.from(JSON.stringify(orderEvent)),
      properties: { headers: {} },
    } as unknown as ConsumeMessage);
    await new Promise((r) => setTimeout(r, 10));

    expect(mockChannel.sendToQueue).toHaveBeenCalledWith(
      'notification-service.events',
      expect.any(Buffer),
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-retry-count': 1 }),
      }),
    );

    // Exhausted retries (retry count 2 >= maxRetries 2) -> routed to DLQ via nack
    consumerCallback?.({
      content: Buffer.from(JSON.stringify(orderEvent)),
      properties: { headers: { 'x-retry-count': 2 } },
    } as unknown as ConsumeMessage);
    await new Promise((r) => setTimeout(r, 10));

    expect(mockChannel.nack).toHaveBeenCalledWith(expect.anything(), false, false);
    await bus.close();
  });
});

describe('MessagingModule', () => {
  it('selects RabbitMqEventBus when rabbitMqUrl is provided and InMemoryEventBusAdapter otherwise', () => {
    const rabbitDynamic = MessagingModule.forRoot({
      serviceName: 'auth-service',
      rabbitMqUrl: 'amqp://localhost:5672',
    });
    const rabbitProvider = rabbitDynamic.providers?.find(
      (p) => typeof p === 'object' && 'provide' in p && p.provide === EVENT_PUBLISHER,
    ) as { useValue: unknown };
    expect(rabbitProvider.useValue).toBeInstanceOf(RabbitMqEventBus);

    const memoryDynamic = MessagingModule.forRoot({
      serviceName: 'auth-service',
    });
    const memoryProvider = memoryDynamic.providers?.find(
      (p) => typeof p === 'object' && 'provide' in p && p.provide === EVENT_PUBLISHER,
    ) as { useValue: unknown };
    expect(memoryProvider.useValue).toBeInstanceOf(InMemoryEventBusAdapter);
  });
});
