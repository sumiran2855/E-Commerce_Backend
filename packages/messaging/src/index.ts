import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import type {
  DomainEventEnvelope,
  DomainEventMap,
  DomainEventType,
} from '@dmarket/event-contracts';

export const EVENT_PUBLISHER = Symbol('EVENT_PUBLISHER');
export const EVENT_CONSUMER = Symbol('EVENT_CONSUMER');

export type EventHandler<K extends DomainEventType = DomainEventType> = (
  event: DomainEventEnvelope<K, DomainEventMap[K]>,
) => Promise<void>;

export interface EventPublisher {
  publish<K extends DomainEventType>(
    event: DomainEventEnvelope<K, DomainEventMap[K]>,
  ): Promise<void>;
}

export interface EventConsumer {
  subscribe<K extends DomainEventType>(eventType: K, handler: EventHandler<K>): void;
}

export interface OutboxRecord {
  id: string;
  eventType: DomainEventType;
  payload: unknown;
  status: 'PENDING' | 'PUBLISHED' | 'FAILED';
  attempts: number;
  createdAt: Date;
}

/**
 * Local development & test in-memory event bus with idempotency, retries, and DLQ tracking.
 */
export class InMemoryEventBusAdapter implements EventPublisher, EventConsumer {
  private readonly handlers = new Map<DomainEventType, EventHandler[]>();
  private readonly processedEventIds = new Set<string>();
  public readonly deadLetterQueue: DomainEventEnvelope[] = [];

  subscribe<K extends DomainEventType>(eventType: K, handler: EventHandler<K>): void {
    const existing = this.handlers.get(eventType) ?? [];
    existing.push(handler as EventHandler);
    this.handlers.set(eventType, existing);
  }

  async publish<K extends DomainEventType>(
    event: DomainEventEnvelope<K, DomainEventMap[K]>,
  ): Promise<void> {
    if (this.processedEventIds.has(event.eventId)) {
      return;
    }
    this.processedEventIds.add(event.eventId);

    const listeners = this.handlers.get(event.eventType) ?? [];
    for (const listener of listeners) {
      let succeeded = false;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          await listener(event);
          succeeded = true;
          break;
        } catch {
          if (attempt === 3) {
            this.deadLetterQueue.push(event);
          }
        }
      }
      if (!succeeded) {
        continue;
      }
    }
  }
}

export interface AwsSnsConfig {
  region: string;
  endpoint?: string;
  topicArn: string;
}

export class AwsSnsEventPublisher implements EventPublisher {
  private readonly client: SNSClient;
  private readonly topicArn: string;

  constructor(config: AwsSnsConfig) {
    this.client = new SNSClient({
      region: config.region,
      endpoint: config.endpoint,
    });
    this.topicArn = config.topicArn;
  }

  async publish<K extends DomainEventType>(
    event: DomainEventEnvelope<K, DomainEventMap[K]>,
  ): Promise<void> {
    await this.client.send(
      new PublishCommand({
        TopicArn: this.topicArn,
        Message: JSON.stringify(event),
        MessageAttributes: {
          eventType: { DataType: 'String', StringValue: event.eventType },
          eventVersion: { DataType: 'String', StringValue: event.eventVersion },
          correlationId: { DataType: 'String', StringValue: event.correlationId },
        },
      }),
    );
  }
}

export { RabbitMqEventBus, type RabbitMqConfig } from './rabbitmq.adapter';
export { MessagingModule, type MessagingModuleOptions } from './messaging.module';
