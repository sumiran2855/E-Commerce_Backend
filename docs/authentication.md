# Authentication Architecture

- **Password Hashing**: `argon2id` in `auth-service`.
- **Tokens**: Asymmetric `RS256` JWT access tokens (`15m` TTL) signed with `jose`, validated with issuer (`nextcommerce`), audience (`nextcommerce-api`), and signature.
- **Sessions**: Opaque refresh tokens stored as SHA-256 hashes in `refresh_sessions` with rotation and reuse detection.
- **Account Lockout**: Locks for 15 minutes after 5 consecutive failed logins.
- **Cookies**: `nc_refresh_token` (`HttpOnly`, `SameSite=Lax`) and `nc_csrf_token` for BFF frontend integration.
