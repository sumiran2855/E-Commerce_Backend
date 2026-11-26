# Observability

- Structured JSON logging via `nestjs-pino` (`@dmarket/logger`) with automatic `x-correlation-id` propagation (`CorrelationIdInterceptor`).
- Health probes on every service: `GET /health/live` (process liveness) and `GET /health/ready` (readiness).
- AWS CloudWatch container logs and OpenTelemetry trace-context propagation ready.
