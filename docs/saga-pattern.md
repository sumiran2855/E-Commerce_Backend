# Saga Pattern (Checkout Orchestration)

Order checkout spans `cart-service`, `inventory-service`, `promotion-service`, `payment-service`, and `order-service`.
- **Compensating Actions**:
  - Payment fails -> Release reserved stock in `inventory-service` + mark order `CANCELLED`.
  - Reservation expires -> Cancel `PENDING` order.
  - Order cancelled -> Release stock + initiate refund if digital payment captured.
