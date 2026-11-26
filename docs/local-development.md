# Local Development

1. `pnpm install`
2. `pnpm infra:up` (starts MongoDB 8.0 replica set, Redis 7.4, LocalStack S3/SNS/SQS)
3. `pnpm dev` (starts all 15 services with streaming logs) or `pnpm --filter auth-service dev` for an isolated service.
4. `pnpm test` and `pnpm test:e2e` run unit and Supertest + `MongoMemoryServer` integration tests without requiring Docker.
