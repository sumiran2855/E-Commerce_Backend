# Service Boundaries

- No service may query another service's MongoDB database directly.
- Synchronous lookups go through REST with `x-correlation-id`, `x-internal-service-secret`, and explicit timeouts.
- Asynchronous workflows use `@dmarket/event-contracts` and `@dmarket/messaging`.
- API Gateway contains zero domain business logic.
