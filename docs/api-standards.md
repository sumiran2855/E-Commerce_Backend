# API Standards

All public routes are versioned under `/api/v1/...`.
- Success envelope: `{ success: true, message, data, meta? }`
- Error envelope: `{ success: false, message, error: { code, details }, timestamp, path, correlationId? }`
- Validation: `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
- Swagger UI available at `/api/docs` on the gateway and each microservice.
