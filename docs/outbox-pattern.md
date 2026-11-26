# Transactional Outbox Pattern

Important domain state changes (e.g., `order.created`, `payment.succeeded`) are persisted in an `OutboxRecord` (`PENDING` -> `PUBLISHED` / `FAILED`) in the same service database before dispatching to SNS/SQS, preventing dual-write inconsistencies.
