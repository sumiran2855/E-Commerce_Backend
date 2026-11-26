# Security & Compliance Foundations

- Helmet HTTP headers, strict CORS allowlist, 1MB JSON body limit, `@nestjs/throttler` rate limiting.
- Argon2id password hashing, RS256 JWTs, SHA-256 hashed refresh tokens with rotation.
- Pino redaction of `authorization`, `cookie`, `password`, `refreshToken`, `otp`, and `x-internal-service-secret`.
- **DPDP Act & Indian E-Commerce Compliance Review Required**: Data retention policies, consent logs, GST invoice archiving, and RBI payment aggregator rules require legal/compliance sign-off before production launch.
