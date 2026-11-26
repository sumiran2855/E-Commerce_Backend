import { InMemoryEventBusAdapter } from '@dmarket/messaging';

export function createTestEventBus(): InMemoryEventBusAdapter {
  return new InMemoryEventBusAdapter();
}

export function createTestCorrelationId(): string {
  return `test-${crypto.randomUUID()}`;
}
