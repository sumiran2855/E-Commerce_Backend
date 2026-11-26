# Backend System Architecture

```mermaid
flowchart TD
  FE["Frontend Apps (Storefront :3000, Seller :3001, Admin :3002)"] --> ALB["ALB + CloudFront / AWS WAF"]
  ALB --> GW["API Gateway (:4000)"]
  GW --> AUTH["Auth Service (:4001)"]
  GW --> USER["User Service (:4002)"]
  GW --> SELLER["Seller Service (:4003)"]
  GW --> CATALOG["Catalog Service (:4004)"]
  GW --> CART["Cart Service (:4006)"]
  GW --> ORDER["Order Service (:4007)"]
  GW --> PAY["Payment Service (:4008)"]
  AUTH --> SNS["AWS SNS / SQS (Local InMemory / LocalStack)"]
  ORDER --> SNS
  PAY --> SNS
  SNS --> NOTIF["Notification Service (:4011)"]
  SNS --> SEARCH["Search Service (:4013)"]
```
