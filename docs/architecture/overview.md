# Monvella Architecture Overview

Monvella is a pnpm workspace monorepo organized around an Android-first Expo mobile client, a NestJS modular-monolith REST API, and shared TypeScript packages.

## Monorepo Layout

```text
monvella/
├── apps/
│   ├── api/            # NestJS REST API (Native ESM + NodeNext)
│   └── mobile/         # Expo React Native + Expo Router + NativeWind
├── packages/
│   ├── database/       # Framework-agnostic Prisma 7 schema & generated client
│   └── contracts/      # Shared framework-agnostic API types
└── docs/
    ├── architecture/
    ├── api/
    ├── context/        # Distilled FYP proposal context
    ├── database/
    └── decisions/
```

## Backend Modular Monolith (`apps/api`)

`apps/api` uses a domain-oriented modular monolith with eight initial domain modules:
- `auth` — JWT authentication, refresh-token rotation, server-side session management (planned)
- `users` — User profile, preferences, and learning progression state (planned)
- `transactions` — Manual income/expense records, categorization, filtering (planned)
- `budgets` — Budget planning and framework engine (`50/30/20`, `80/20`, `Envelope`) (planned)
- `recurring-payments` — Manual commitments and rule-based pattern suggestions (planned)
- `insights` — Rule-based planned-vs-actual spending analysis and feedback (planned)
- `learning` — Predefined financial learning lessons, scenarios, and progression (planned)
- `trips` — Collaborative group-trip budgeting and shared expense monitoring (planned)

Shared infrastructure resides separately in:
- `src/prisma/` (`PrismaModule`, `PrismaService`)
- `src/config/` (environment validation)
- `src/common/` (HTTP exception filter and shared utilities)
- `src/health/` (infrastructure health probe)

## ESM, TypeScript, and Loading Layers

Monvella runs on Node.js 26 with Native ESM (`"type": "module"` in `apps/api`, `packages/database`, and `packages/contracts`).

| Layer | Loader / Compiler | Decorator Metadata | Relative Import Extension |
|---|---|---|---|
| `apps/api/src/` -> `dist/` | `tsc` via Nest CLI (`nest start --watch`, `nest build`) | Yes (`emitDecoratorMetadata: true`) | `.js` |
| `packages/database/src/` | Node.js 26 native TypeScript type stripping | No (framework-agnostic) | `.ts` |
| `packages/contracts/src/` | Node.js 26 type stripping / Metro | No (types only) | `.ts` |

### Key Configuration Rules
- Do **not** use `tsx` as the NestJS runner: its `esbuild` transform does not emit `design:paramtypes` decorator metadata, breaking NestJS constructor dependency injection.
- Keep `"ts-node": { "esm": true }` and `"rewriteRelativeImportExtensions": true` in `apps/api/tsconfig.json`.
- Keep `"incremental": false` in `apps/api/tsconfig.build.json` when `nest-cli.json` uses `"deleteOutDir": true` so `tsc` always re-emits `dist/` after `dist/` is cleaned.
