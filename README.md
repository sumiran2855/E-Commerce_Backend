# DMarket / NextCommerce Backend (`Backend`)

Production-oriented, scalable **NestJS Microservices** monorepo for **DMarket** (targeting the Indian multi-vendor e-commerce market).

## Architecture Overview

- **API Gateway** (`apps/api-gateway`, port `4000`): Single public entry point (`/api/v1/*`) handling CORS, Helmet security headers, rate limiting, correlation IDs, request-size limits, Swagger (`/api/docs`), and reverse-proxying to internal microservices.
- **14 Domain Microservices** (`ports 4001–4014`): Each service owns its own NestJS app, logical MongoDB database (`DMarket_*`), health probes (`/health/live`, `/health/ready`), Swagger docs, and Dockerfile.
- **Shared Packages** (`packages/*`): `common`, `config`, `database`, `logger`, `observability`, `messaging`, `event-contracts`, `auth`, `validation`, `api-contracts`, `utilities`, `testing`, `eslint-config`, `typescript-config`.

## Microservices & Ports

| Service | Port | Logical DB | Responsibility |
| --- | --- | --- | --- |
| `api-gateway` | `4000` | — | Public entry point, CORS, rate-limit, proxy |
| `auth-service` | `4001` | `DMarket_auth` | Identity, Argon2id, RS256 JWT, refresh rotation |
| `user-service` | `4002` | `DMarket_users` | Customer profile, addresses, preferences |
| `seller-service` | `4003` | `DMarket_sellers` | Seller onboarding, GSTIN/PAN, verification |
| `catalog-service` | `4004` | `DMarket_catalog` | Products, variants, categories, moderation |
| `inventory-service` | `4005` | `DMarket_inventory` | Atomic stock reservations & reconciliation |
| `cart-service` | `4006` | `DMarket_carts` | Multi-seller carts, guest & auth persistence |
| `order-service` | `4007` | `DMarket_orders` | Checkout Saga, parent/suborder snapshots |
| `payment-service` | `4008` | `DMarket_payments` | Digital (Razorpay adapter) & COD + webhooks |
| `promotion-service` | `4009` | `DMarket_promotions` | Coupons, discount rules, eligibility |
| `shipping-service` | `4010` | `DMarket_shipping` | Shipments, Indian PIN code serviceability |
| `notification-service` | `4011` | `DMarket_notifications` | Async email/SMS/OTP/in-app delivery |
| `review-service` | `4012` | `DMarket_reviews` | Verified-purchase reviews & moderation |
| `search-service` | `4013` | `DMarket_search` | Catalog search (MongoDB + OpenSearch adapter) |
| `media-service` | `4014` | `DMarket_media` | Private S3 signed upload URLs & validation |

## Prerequisites & Setup

- **Node.js**: `>= 20.11.0`
- **pnpm**: `>= 10.0.0`
- **Docker** (for local MongoDB replica set, Redis, and LocalStack SNS/SQS/S3)

```bash
pnpm install
pnpm infra:up
```

## Commands

```bash
pnpm dev                          # Start all services with streaming logs
pnpm --filter auth-service dev    # Start a single service in watch mode
pnpm build                        # Build all packages and services
pnpm typecheck                    # Strict TypeScript check
pnpm lint                         # ESLint across workspace
pnpm test                         # Unit tests
pnpm test:e2e                     # Integration & E2E tests (MongoMemoryServer + Supertest)
pnpm format                       # Prettier formatting
pnpm infra:up / infra:down        # Start/stop local Docker dependencies
```

## Documentation

See [`docs/`](./docs/architecture.md) for detailed architecture, database ownership, Saga/Outbox patterns, security, AWS ECS Fargate deployment, and frontend integration guides.
