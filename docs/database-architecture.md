# Database Architecture (MongoDB)

Each microservice owns a dedicated logical database (`DMarket_auth`, `DMarket_users`, `DMarket_sellers`, `DMarket_catalog`, `DMarket_inventory`, `DMarket_carts`, `DMarket_orders`, `DMarket_payments`, `DMarket_promotions`, `DMarket_shipping`, `DMarket_notifications`, `DMarket_reviews`, `DMarket_search`, `DMarket_media`).

- Connection pooling (`maxPoolSize: 20`, `minPoolSize: 2`) configured in `@dmarket/database`.
- TTL indexes automatically purge expired `refresh_sessions` and `carts`.
- Compound unique indexes enforce verified-purchase review uniqueness and seller-SKU uniqueness.
- Production recommendation: MongoDB Atlas on AWS (private VPC peering).
