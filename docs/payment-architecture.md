# Payment Architecture

- **Digital Payments**: Provider-independent adapter (prepared for Razorpay). Webhooks verify HMAC SHA-256 signatures via `verifyWebhookSignature` (`timingSafeEqual`) and enforce `idempotencyKey` uniqueness.
- **Cash on Delivery (COD)**: Tracked separately (`COD_PENDING_COLLECTION` -> `COD_COLLECTED`) without creating synthetic digital capture records.
