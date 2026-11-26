# Event-Driven Architecture

Every domain event uses `DomainEventEnvelope` (`eventId`, `eventType`, `eventVersion`, `occurredAt`, `producer`, `correlationId`, `payload`) from `@dmarket/event-contracts`.
- Local development uses `InMemoryEventBusAdapter` (idempotent `eventId` deduplication, 3 retries, DLQ).
- Production uses `AwsSnsEventPublisher` + SQS queues with redrive DLQ policies.
