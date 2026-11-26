# Authorization Architecture

Roles (`CUSTOMER`, `SELLER`, `ADMIN`, `SUPER_ADMIN`) map to granular permissions (`profile:read`, `product:create`, `seller:approve`, etc.) in `@dmarket/auth`.

- Enforced via `@Roles()`, `@RequirePermissions()`, `RolesGuard`, and `PermissionsGuard`.
- Internal service-to-service routes are protected by `InternalServiceGuard` (`x-internal-service-secret`).
