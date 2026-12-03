# API & Swagger Conventions

Monvella exposes a REST API using NestJS, `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`), a global `HttpExceptionFilter`, and OpenAPI documentation via `@nestjs/swagger`.

## Base URLs (Local Development)

- **API Base Prefix:** `http://localhost:3000/v1`
- **Swagger UI:** `http://localhost:3000/docs`
- **OpenAPI JSON:** `http://localhost:3000/docs-json`
- **Health Endpoint:** `GET /v1/health`

## Environment Variables (`apps/api/.env`)

```dotenv
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://monvella:monvella_dev@localhost:5432/monvella_db?schema=public"
CORS_ORIGIN="*"
```

## Planned Authentication Architecture (Not Implemented in Foundation Stage)

Authentication will be implemented in the next stage with:
- Short-lived JWT access tokens
- Longer-lived refresh tokens with rotation
- Hashed refresh-token values stored server-side with session tracking and revocation/logout
- Expo SecureStore on mobile for sensitive token storage
