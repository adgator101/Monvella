# Database & Prisma Setup

Monvella uses PostgreSQL with Prisma ORM v7 (`@prisma/client`, `@prisma/adapter-pg`, `prisma`) isolated inside `packages/database` (`@monvella/database`).

## Package Design

- `@monvella/database` is completely **framework-agnostic** (no `@nestjs/common` dependency).
- `prisma/schema.prisma` generates the client into `packages/database/src/generated/` using `provider = "prisma-client"`.
- `packages/database/src/index.ts` exports `export * from './generated/client.ts';` with an explicit `.ts` extension for Node.js 26 native type stripping.
- `apps/api/src/prisma/prisma.service.ts` provides the NestJS `@Injectable()` wrapper extending `PrismaClient` with `PrismaPg`, connecting on `onModuleInit()` and disconnecting on `onModuleDestroy()`.

## Environment Variables

Copy `packages/database/.env.example` to `packages/database/.env` and set `DATABASE_URL`:

```dotenv
DATABASE_URL="postgresql://monvella:monvella_dev@localhost:5432/monvella_db?schema=public"
```

## Commands

Run from the repository root:

- Generate Prisma Client: `pnpm db:generate`
- Create and apply a development migration: `pnpm db:migrate`
- Apply existing migrations (CI / production): `pnpm db:deploy`
- Open Prisma Studio: `pnpm db:studio`

## Known Constraints

- Node.js 26 native type stripping does not compile decorators (`@Injectable()`), so NestJS services must live in `apps/api` and be compiled by `tsc`.
- Prisma 7 reads `DATABASE_URL` via `packages/database/prisma.config.ts` (`env('DATABASE_URL')`), not directly inside `schema.prisma`.
