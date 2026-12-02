# Monvella

Android-first personal and collaborative budgeting application with gamified financial learning.

## Repository Structure

```text
monvella/
├── apps/
│   ├── api/            # NestJS REST API (Native ESM + NodeNext)
│   └── mobile/         # Expo React Native + Expo Router + NativeWind
├── packages/
│   ├── database/       # Framework-agnostic Prisma 7 schema & generated Client
│   └── contracts/      # Shared API types and contracts
├── package.json
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

## Prerequisites

- **Node.js:** `>= 26.0.0` (verified on `v26.12.1`)
- **pnpm:** `>= 10.0.0` (verified on `10.19.0`)
- **PostgreSQL:** `16+`
- **Android Development Builds:** Android SDK (`ANDROID_HOME`), JDK 17+, and an Android emulator or physical device (or EAS Build)

## Quick Start

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   - Copy `packages/database/.env.example` to `packages/database/.env`
   - Copy `apps/api/.env.example` to `apps/api/.env`
   - Copy `apps/mobile/.env.example` to `apps/mobile/.env`

3. **Generate Prisma Client & apply database migrations:**
   ```bash
   pnpm db:generate
   pnpm db:migrate
   ```

4. **Run applications independently:**
   - Start NestJS API (`http://localhost:3000/v1`, Swagger at `http://localhost:3000/docs`):
     ```bash
     pnpm dev:api
     ```
   - Start Expo Mobile dev server:
     ```bash
     pnpm dev:mobile
     ```
   - Build & run Android development build (requires Android SDK + emulator/device):
     ```bash
     pnpm --filter @monvella/mobile android
     ```

## Verification Commands

- Typecheck all workspaces: `pnpm typecheck`
- Build API: `pnpm build:api`
- Run API tests: `pnpm test:api`
