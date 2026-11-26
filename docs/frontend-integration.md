# Frontend Integration Guide

- **API Base URL**: `http://localhost:4000/api/v1` (or `https://api.nextcommerce.in/api/v1`)
- **CORS & Cookies**: Gateway enables `credentials: true` for `http://localhost:3000`, `3001`, `3002`.
- **Auth Session**: `POST /api/v1/auth/login` sets `nc_refresh_token` (`HttpOnly`) and `nc_csrf_token` (read by `Frontend/packages/api-client` and sent as `X-CSRF-Token`).
- **Response Contract**: Matches `ApiResponse<T>` and `ApiErrorResponse` expected by `@nextcommerce/api-client`.
- **Swagger UI**: `http://localhost:4000/api/docs`.
