import { Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import amqp, { type Channel, type ChannelModel, type ConsumeMessage } from 'amqplib';
import type {
  DomainEventEnvelope,
  DomainEventMap,
  DomainEventType,
} from '@dmarket/event-contracts';
import type { EventConsumer, EventHandler, EventPublisher } from './index';

export interface RabbitMqConfig {
  url: string;
  serviceName: string;
  exchange?: string;
  prefetch?: number;
  maxRetries?: number;
}

/**
 * RabbitMQ topic-exchange event bus with durable queues, retries, and dead-letter routing.
 */
export class RabbitMqEventBus
  implements EventPublisher, EventConsumer, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RabbitMqEventBus.name);
  private readonly exchange: string;
  private readonly dlxExchange: string;
  private readonly queueName: string;
  private readonly dlqName: string;
  private readonly prefetch: number;
  private readonly maxRetries: number;
  private readonly handlers = new Map<DomainEventType, EventHandler[]>();
  private readonly processedEventIds = new Set<string>();

  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private connectPromise: Promise<void> | null = null;
  private isConsuming = false;

  constructor(private readonly config: RabbitMqConfig) {
    this.exchange = config.exchange ?? 'dmarket.events';
    this.dlxExchange = `${this.exchange}.dlx`;
    this.queueName = `${config.serviceName}.events`;
    this.dlqName = `${this.queueName}.dlq`;
    this.prefetch = config.prefetch ?? 10;
    this.maxRetries = config.maxRetries ?? 3;
  }

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.close();
  }

  async connect(): Promise<void> {
    if (this.channel) {
      return;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = this.establishConnection();
    try {
      await this.connectPromise;
    } finally {
      this.connectPromise = null;
    }
  }

  subscribe<K extends DomainEventType>(eventType: K, handler: EventHandler<K>): void {
    const existing = this.handlers.get(eventType) ?? [];
    existing.push(handler as EventHandler);
    this.handlers.set(eventType, existing);

    if (this.channel) {
      void this.bindAndConsume(eventType);
    }
  }

  async publish<K extends DomainEventType>(
    event: DomainEventEnvelope<K, DomainEventMap[K]>,
  ): Promise<void> {
    await this.connect();
    if (!this.channel) {
      throw new Error('RabbitMQ channel is not initialized');
    }

    const payload = Buffer.from(JSON.stringify(event), 'utf8');
    this.channel.publish(this.exchange, event.eventType, payload, {
      persistent: true,
      contentType: 'application/json',
      messageId: event.eventId,
      correlationId: event.correlationId,
      timestamp: Date.now(),
      headers: {
        producer: event.producer,
        eventVersion: event.eventVersion,
      },
    });
  }

  async close(): Promise<void> {
    this.isConsuming = false;
    try {
      await this.channel?.close();
    } finally {
      this.channel = null;
      try {
        await this.connection?.close();
      } finally {
        this.connection = null;
      }
    }
  }

  private async establishConnection(): Promise<void> {
    const connection = await amqp.connect(this.config.url);
    const channel = await connection.createChannel();
    await channel.prefetch(this.prefetch);

    await channel.assertExchange(this.exchange, 'topic', { durable: true });
    await channel.assertExchange(this.dlxExchange, 'topic', { durable: true });

    await channel.assertQueue(this.dlqName, { durable: true });
    await channel.bindQueue(this.dlqName, this.dlxExchange, '#');

    await channel.assertQueue(this.queueName, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': this.dlxExchange,
      },
    });

    this.connection = connection;
    this.channel = channel;

    for (const eventType of this.handlers.keys()) {
      await this.bindAndConsume(eventType);
    }

    this.logger.log(
      `Connected to RabbitMQ exchange "${this.exchange}" with queue "${this.queueName}"`,
    );
  }

  private async bindAndConsume(eventType: DomainEventType): Promise<void> {
    if (!this.channel) {
      return;
    }

    await this.channel.bindQueue(this.queueName, this.exchange, eventType);

    if (!this.isConsuming) {
      this.isConsuming = true;
      await this.channel.consume(this.queueName, (msg) => {
        if (msg) {
          void this.handleMessage(msg);
        }
      });
    }
  }

  private async handleMessage(msg: ConsumeMessage): Promise<void> {
    if (!this.channel) {
      return;
    }

    let event: DomainEventEnvelope<DomainEventType, DomainEventMap[DomainEventType]>;
    try {
      event = JSON.parse(msg.content.toString('utf8')) as DomainEventEnvelope<
        DomainEventType,
        DomainEventMap[DomainEventType]
      >;
    } catch (error) {
      this.logger.error('Invalid JSON event payload; routing to DLQ', error);
      this.channel.nack(msg, false, false);
      return;
    }

    if (this.processedEventIds.has(event.eventId)) {
      this.channel.ack(msg);
      return;
    }

    const listeners = this.handlers.get(event.eventType) ?? [];
    if (listeners.length === 0) {
      this.channel.ack(msg);
      return;
    }

    try {
      for (const listener of listeners) {
        await listener(event);
      }
      this.processedEventIds.add(event.eventId);
      this.channel.ack(msg);
    } catch (error) {
      const retries = Number(msg.properties.headers?.['x-retry-count'] ?? 0);
      if (retries < this.maxRetries) {
        this.logger.warn(
          `Retrying event ${event.eventType} (${event.eventId}) attempt ${retries + 1}/${this.maxRetries}`,
        );
        this.channel.sendToQueue(this.queueName, msg.content, {
          persistent: true,
          contentType: 'application/json',
          messageId: event.eventId,
          correlationId: event.correlationId,
          headers: {
            ...(msg.properties.headers ?? {}),
            'x-retry-count': retries + 1,
          },
        });
        this.channel.ack(msg);
      } else {
        this.logger.error(
          `Event ${event.eventType} (${event.eventId}) exhausted retries; routing to DLQ`,
          error,
        );
        this.channel.nack(msg, false, false);
      }
    }
  }
}
