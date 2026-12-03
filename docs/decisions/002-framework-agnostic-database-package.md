# ADR-002: Framework-Agnostic `@monvella/database` and API-Local `PrismaService`

## Status
Accepted

## Context
Node.js 26 native TypeScript type stripping loads raw `.ts` files directly from disk without compiling decorators (`@Injectable()`). Additionally, exporting a framework-coupled singleton `PrismaService` from a shared database package couples Prisma generation to NestJS lifecycle/DI and fails under Node 26 type stripping.

## Decision
1. Keep `packages/database` (`@monvella/database`) completely framework-agnostic (no `@nestjs/common` dependency).
2. Generate the Prisma Client into `packages/database/src/generated/` using Prisma 7's `prisma-client` generator and re-export it via `export * from './generated/client.ts'` in `packages/database/src/index.ts`.
3. Implement `PrismaService` and `PrismaModule` locally inside `apps/api/src/prisma/` so `tsc` compiles `@Injectable()` and constructor metadata (`ConfigService`) properly.
4. Connect in `onModuleInit()` and disconnect in `onModuleDestroy()` using `@prisma/adapter-pg`.

## Consequences
- `packages/database` can be consumed directly by Node.js 26 without a separate build step.
- NestJS owns database connection lifecycle and dependency injection cleanly.
