# User and Profile Management — Technical Design

**Status:** Revised for Authentication & Basic Profile Foundation (Week 1 Scope + Target Architecture)  
**Aligned With:** [Architecture Overview](file:///home/adgator101/Desktop/Projects/Monvella/docs/architecture/overview.md), [ADR-001](file:///home/adgator101/Desktop/Projects/Monvella/docs/decisions/001-native-esm-and-nestjs-tooling.md), [ADR-002](file:///home/adgator101/Desktop/Projects/Monvella/docs/decisions/002-framework-agnostic-database-package.md), [ADR-003](file:///home/adgator101/Desktop/Projects/Monvella/docs/decisions/003-modular-monolith.md), [REST & Swagger Conventions](file:///home/adgator101/Desktop/Projects/Monvella/docs/api/rest-and-swagger.md)

---

## 1. Architectural Alignment & Scope Boundaries

- **Existing Infrastructure Reused:**
  - Global [`PrismaModule`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/prisma/prisma.module.ts) / [`PrismaService`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/prisma/prisma.service.ts) (`@monvella/database`, Prisma 7 `@prisma/adapter-pg`).
  - Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`), [`HttpExceptionFilter`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/common/filters/http-exception.filter.ts), and Swagger `.addBearerAuth()` in [`main.ts`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/main.ts).
  - Shared TypeScript response contracts in `@monvella/contracts` paired with `class-validator` / `@nestjs/swagger` DTOs in `apps/api`.
- **Tooling Constraints:**
  - Native ESM (`"type": "module"`, `"moduleResolution": "NodeNext"`): all relative imports inside `apps/api/src/` use explicit `.js` extensions (`ADR-001`).
  - `packages/database` stays framework-agnostic (`ADR-002`).
- **Subsystem Boundary:**
  - `AuthModule` + `UsersModule` deliver authentication, session lifecycle, minimal user/profile persistence, `JwtAuthGuard`, `@Public()`, and `@CurrentUser()`.
  - Future modules (`TransactionsModule`, `BudgetsModule`, `RecurringPaymentsModule`, `InsightsModule`, `LearningModule`, `TripsModule`) own their own domain tables, domain preferences, personal `userId` query scoping, and collaborative `TripMember` authorization.

---

## 2. Authentication Flow & Token Lifecycle

### Token Design

| Token | Format | Default TTL | Server Persistence | Client Storage (Planned Mobile) |
|---|---|---|---|---|
| **Access Token** | Signed JWT (HS256 via `@nestjs/jwt`, `JWT_ACCESS_SECRET`) | `15m` | Stateless (verified via signature, `type: 'access'`, `exp`) | Memory / `expo-secure-store` |
| **Refresh Token** | Signed JWT (HS256 via `@nestjs/jwt`, `JWT_REFRESH_SECRET`) | `30d` | Argon2id hash (`refreshTokenHash`, `previousTokenHash`) in `AuthSession` | `expo-secure-store` |

```ts
export interface AccessTokenPayload {
  sub: string;  // User.id (UUID)
  sid: string;  // AuthSession.id (UUID)
  type: 'access';
  iat?: number; // Issued at (epoch seconds)
  exp?: number; // Expires at (epoch seconds)
}

export interface RefreshTokenPayload {
  sub: string;  // User.id (UUID)
  sid: string;  // AuthSession.id (UUID)
  jti: string;  // Unique token ID (UUID) per rotation
  type: 'refresh';
  iat?: number;
  exp?: number;
}
```

### Rotation, Concurrency, Reuse Detection & Logout Semantics

1. **Multi-Session Support:** Each `register` (auto-login) or `login` creates a distinct `AuthSession` row, supporting multiple concurrent devices without invalidating other sessions.
2. **Atomic Conditional Rotation (Concurrency Safety):**
   - `POST /v1/auth/refresh` verifies the refresh JWT via `JwtService.verifyAsync` (`JWT_REFRESH_SECRET` + `type === 'refresh'`), extracts `{ sub, sid }`, and loads the `AuthSession` (with `user.status`).
   - If the session does not exist, `session.userId !== sub`, `user.status !== ACTIVE`, `revokedAt !== null`, or `expiresAt <= now`, it rejects with `401 Unauthorized`.
   - **Reuse Detection:** Using `argon2.verify`, if `previousTokenHash` exists and verifies against the presented refresh token, the system treats it as replay of an already-rotated token, commits `revokedAt = now()` on that `AuthSession` (committed outside any throwing rollback transaction so the revocation persists!), and throws `401 Unauthorized`.
   - **Concurrent Refresh Race Prevention:** Rotation verifies the presented refresh token against `session.refreshTokenHash`, signs a fresh refresh JWT (with a new `jti`), hashes it with Argon2id, and executes an atomic conditional update:
     `UPDATE AuthSession SET previousTokenHash = loadedHash, refreshTokenHash = newHash, lastUsedAt = now() WHERE id = sessionId AND revokedAt IS NULL AND expiresAt > now() AND refreshTokenHash = loadedHash`.
     Because PostgreSQL locks the matched row under `READ COMMITTED`, at most **one** concurrent refresh request using the same token can achieve `count === 1`. Any losing concurrent request fails deterministically with `401 Unauthorized` without creating divergent token chains. (Mobile clients should still serialize refresh calls via a single-flight promise to avoid benign races triggering reuse detection.)
3. **Logout Semantics (`POST /v1/auth/logout`):**
   - Protected by `JwtAuthGuard` (`@ApiBearerAuth()`), takes no request body, and revokes `currentUser.sessionId` (`WHERE id = sessionId AND userId = userId AND revokedAt IS NULL`, setting `revokedAt = now()`).
   - Revoking the session immediately blocks all future `POST /v1/auth/refresh` requests for that session (`401 Unauthorized`) while leaving other device sessions unaffected.
   - *Trade-off:* Because access tokens remain stateless during their short 15-minute lifetime, an already-issued access token remains accepted until `exp` unless per-request session lookup is enabled later; refresh is blocked immediately.

```mermaid
sequenceDiagram
    autonumber
    actor Client as API Client / Mobile
    participant Guard as JwtAuthGuard
    participant Auth as AuthController / AuthService
    participant DB as PostgreSQL (Prisma)

    Note over Client,DB: Register / Login (Auto-Login on Register)
    Client->>Auth: POST /v1/auth/register or /v1/auth/login
    Auth->>DB: Create or fetch User (ACTIVE) + create AuthSession
    Auth-->>Client: 201 / 200 { accessToken, expiresIn, refreshToken, user }

    Note over Client,DB: Authenticated Request
    Client->>Guard: GET /v1/users/me (Authorization: Bearer accessToken)
    Guard->>Guard: Verify JWT signature, type=access, exp
    Guard-->>Client: Inject @CurrentUser() { userId, sessionId } -> 200 OK

    Note over Client,DB: Atomic Refresh Rotation & Reuse Detection
    Client->>Auth: POST /v1/auth/refresh { refreshToken }
    Auth->>Auth: Verify refresh JWT via JwtService (JWT_REFRESH_SECRET, type=refresh)
    Auth->>DB: Fetch AuthSession by sid (include user.status)
    alt Missing, user mismatch, inactive user, expired, or revokedAt != null
        Auth-->>Client: 401 Unauthorized
    else argon2.verify(previousTokenHash, refreshToken) == true
        Auth->>DB: Commit AuthSession.revokedAt = now()
        Auth-->>Client: 401 Unauthorized (Reused token detected)
    else argon2.verify(refreshTokenHash, refreshToken) == true
        Auth->>DB: Conditional updateMany (WHERE id, revokedAt IS NULL, expiresAt > now, refreshTokenHash = loadedHash)
        alt count == 1
            Auth-->>Client: 200 OK { accessToken, expiresIn, refreshToken: newJwt }
        else count == 0 (concurrent rotation won)
            Auth-->>Client: 401 Unauthorized
        end
    else Hash mismatch
        Auth-->>Client: 401 Unauthorized
    end

    Note over Client,DB: Current-Session Logout
    Client->>Auth: POST /v1/auth/logout (Bearer accessToken)
    Auth->>DB: Update AuthSession SET revokedAt = now() WHERE id = sid AND userId = sub
    Auth-->>Client: 204 No Content
```

---

## 3. Data Model & Prisma Schema Design

### Minimal Initial Models (Week 1)

Only three models and one enum are added to [`schema.prisma`](file:///home/adgator101/Desktop/Projects/Monvella/packages/database/prisma/schema.prisma) right now. Budget-specific preferences and learning progression are intentionally excluded so future subsystems are not prematurely constrained.

```mermaid
erDiagram
    User ||--|| UserProfile : "1:1 (app-enforced creation, DB unique FK)"
    User ||--o{ AuthSession : "1:N sessions"

    User {
        uuid id PK
        string email UK
        string passwordHash
        enum status "ACTIVE | DEACTIVATED"
        datetime createdAt
        datetime updatedAt
    }

    UserProfile {
        uuid id PK
        uuid userId FK,UK
        string displayName
        string preferredCurrency "default NPR"
        datetime createdAt
        datetime updatedAt
    }

    AuthSession {
        uuid id PK
        uuid userId FK
        string refreshTokenHash
        string previousTokenHash "nullable"
        datetime expiresAt
        datetime revokedAt "nullable"
        datetime lastUsedAt "nullable"
        datetime createdAt
        datetime updatedAt
    }
```

### Proposed Prisma Schema Additions

```prisma
enum UserStatus {
  ACTIVE
  DEACTIVATED
}

model User {
  id           String     @id @default(uuid()) @db.Uuid
  email        String     @unique @db.VarChar(255)
  passwordHash String
  status       UserStatus @default(ACTIVE)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  profile  UserProfile?
  sessions AuthSession[]

  @@index([status])
}

model UserProfile {
  id                String   @id @default(uuid()) @db.Uuid
  userId            String   @unique @db.Uuid
  displayName       String   @db.VarChar(60)
  preferredCurrency String   @default("NPR") @db.VarChar(3)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model AuthSession {
  id                String    @id @default(uuid()) @db.Uuid
  userId            String    @db.Uuid
  refreshTokenHash  String
  previousTokenHash String?
  expiresAt         DateTime
  revokedAt         DateTime?
  lastUsedAt        DateTime?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, revokedAt])
  @@index([expiresAt])
}
```

### Application-Level Guarantee vs. Database-Level Constraints

- **What PostgreSQL enforces:**
  - `User.email` `@unique`: prevents duplicate normalized emails even under concurrent registrations.
  - `UserProfile.userId` FK + `@unique` + `onDelete: Cascade`: prevents an orphaned `UserProfile` without a parent `User`, enforces at most **one** `UserProfile` per `User`, and cascades deletion cleanly.
  - `AuthSession.userId` FK + `onDelete: Cascade`: ensures every session belongs to a valid `User`.
- **What the Application enforces:**
  - Standard PostgreSQL non-deferred foreign keys cannot force a `User` insert to always have a corresponding `UserProfile` row without circular deferred constraints.
  - Therefore, `UsersService.createUserWithProfile(...)` wraps `User` creation and `UserProfile` creation inside a single Prisma interactive `$transaction`, guaranteeing atomicity so no `User` is ever committed without an initialized `UserProfile`.

---

## 4. NestJS Module Responsibilities

| Component | Module / Location | Responsibilities |
|---|---|---|
| `AuthController` | `apps/api/src/modules/auth/auth.controller.ts` | `/v1/auth/register`, `/v1/auth/login`, `/v1/auth/refresh`, `/v1/auth/logout` |
| `AuthService` | `apps/api/src/modules/auth/auth.service.ts` | Registration orchestration, credential validation, session creation, atomic rotation + reuse detection, logout revocation |
| `PasswordService` | `apps/api/src/modules/auth/password.service.ts` | `argon2` (`argon2id`) salted password hashing & constant-time verification |
| `TokenService` | `apps/api/src/modules/auth/token.service.ts` | JWT access & refresh token signing/verification (`@nestjs/jwt`) + Argon2id refresh hash persistence |
| `JwtAuthGuard` | `apps/api/src/modules/auth/guards/jwt-auth.guard.ts` | Global `APP_GUARD`; bypasses `@Public()` routes; validates Bearer JWT and populates `request.user` |
| `@Public()`, `@CurrentUser()` | `apps/api/src/common/auth/` | Route public metadata decorator & authenticated user context extractor (`{ userId, sessionId }`) |
| `UsersController` | `apps/api/src/modules/users/users.controller.ts` | `GET /v1/users/me` (Week 1); `PATCH /v1/users/me` reserved for follow-up User Management iteration |
| `UsersService` | `apps/api/src/modules/users/users.service.ts` | Transactional `User` + `UserProfile` creation, lookup by normalized email, `getProfileByUserId(userId)` |

`AuthModule` imports `UsersModule` and `JwtModule.registerAsync(...)` (reading `ConfigService`). `UsersModule` relies only on global `PrismaModule`, avoiding any circular dependency.

---

## 5. API Endpoints (Week 1 Implementation vs. Deferred)

| Endpoint | Method | Auth | Status (Week 1) | Request DTO | Success Response | Error Codes |
|---|---|---|---|---|---|---|
| `/v1/health` | `GET` | `@Public()` | Existing (update w/ `@Public()`) | — | `200` `HealthResponse` | — |
| `/v1/auth/register` | `POST` | `@Public()` | **Implemented** | `RegisterDto` | `201` `AuthResponse` | `400`, `409` |
| `/v1/auth/login` | `POST` | `@Public()` | **Implemented** | `LoginDto` | `200` `AuthResponse` | `400`, `401` |
| `/v1/auth/refresh` | `POST` | `@Public()` | **Implemented** | `RefreshTokenDto` | `200` `AuthTokensResponse` | `400`, `401` |
| `/v1/auth/logout` | `POST` | `@ApiBearerAuth()` | **Implemented** | — | `204` No Content | `401` |
| `/v1/users/me` | `GET` | `@ApiBearerAuth()` | **Implemented** | — | `200` `UserProfileResponse` | `401` |
| `/v1/users/me` | `PATCH` | `@ApiBearerAuth()` | *Next Iteration* | `UpdateProfileDto` | `200` `UserProfileResponse` | `400`, `401` |

---

## 6. DTOs & Validation Rules (Week 1)

Compatible with global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`:

- **`RegisterDto`**:
  - `email`: trimmed, lowercased, `@IsEmail()`, `@MaxLength(255)`
  - `password`: `@IsString()`, `@MinLength(8)`, `@MaxLength(128)`, non-whitespace check (`@Matches(/\S/)` or custom check)
  - `displayName`: trimmed, `@IsString()`, `@MinLength(2)`, `@MaxLength(60)`
- **`LoginDto`**:
  - `email`: trimmed, lowercased, `@IsEmail()`, `@MaxLength(255)`
  - `password`: `@IsString()`, `@IsNotEmpty()`, `@MaxLength(128)`
- **`RefreshTokenDto`**:
  - `refreshToken`: trimmed, `@IsString()`, `@IsNotEmpty()`, `@MaxLength(2048)`

---

## 7. Authentication Guards & Cross-Cutting Authorization Architecture

```mermaid
flowchart LR
    Req["HTTP Request"] --> Guard["Global JwtAuthGuard (APP_GUARD)"]
    Guard -->|"@Public()"| Public["Health / Auth Public Routes"]
    Guard -->|"Valid Bearer JWT -> @CurrentUser()"| Protected["Protected Route"]
    Protected --> Users["UsersController: GET /v1/users/me (scoped to currentUser.userId)"]
    Protected -.->|"Future Personal Modules"| Personal["Transactions / Budgets / Recurring / Insights / Learning: WHERE userId = currentUser.userId"]
    Protected -.->|"Future Collaborative Module"| Trips["TripsModule: TripMember(tripId, currentUser.userId)"]
```

- **This Week:** `JwtAuthGuard` + `@Public()` + `@CurrentUser()` enforce fail-closed authentication across the API and drive `GET /v1/users/me` and `POST /v1/auth/logout`.
- **Future Subsystems:** Each personal domain implements query-level `userId` ownership scoping when developed; `TripsModule` implements `TripMember` authorization when Trips is developed.

---

## 8. Dependencies & Environment Configuration

- **Password & Token Hashing (`argon2` — `argon2id`):** Installed in `apps/api` (`^0.45.2`) to provide OWASP-recommended `Argon2id` hashing and constant-time verification; verified compatible with Node.js 26 Native ESM.
- **JWT (`@nestjs/jwt`):** Installed in `apps/api` (`^12.0.5`) to provide NestJS-idiomatic `JwtService` and `JwtModule.registerAsync` (wrapping `jsonwebtoken`). Verified compatible with NestJS 11 and Native ESM (`ADR-001` already references `JwtService`).
- **Environment Variables (`apps/api/.env`, `.env.example`, and `env.config.ts`):**
  - `JWT_ACCESS_SECRET` (required non-empty string, minimum 32 characters enforced in `validateEnvironment`)
  - `JWT_REFRESH_SECRET` (required non-empty string, minimum 32 characters enforced in `validateEnvironment`)
  - `JWT_ACCESS_EXPIRES_IN_SECONDS` (optional integer, default `900` = 15 minutes)
  - `REFRESH_TOKEN_TTL_DAYS` (optional integer, default `30`)

---

## 9. Security Considerations

- **No Enumeration:** `login` returns generic `401 Unauthorized` (`"Invalid email or password"`); `refresh` returns generic `401 Unauthorized` (`"Invalid or expired refresh token"`).
- **Secrets & Logs Hygiene:** `passwordHash`, `refreshTokenHash`, and `previousTokenHash` are excluded from all DTOs/responses (`select`/explicit mapping) and never logged.
- **DoS Guard on Hashing:** `128`-character maximum password length bounds `Argon2id` hashing work per request.
- **Data Minimization:** Initial schema stores only `email`, `passwordHash`, `displayName`, and `preferredCurrency = 'NPR'`.

---

## 10. Mobile Authentication Architecture (`apps/mobile`)

### Theme Tokens
- Figma design variables are mirrored 1:1 in [`tokens.json`](file:///home/adgator101/Desktop/Projects/Monvella/apps/mobile/src/theme/tokens.json), exposed to NativeWind via [`tailwind.config.js`](file:///home/adgator101/Desktop/Projects/Monvella/apps/mobile/tailwind.config.js) (`darkMode: 'class'`), and exported to TypeScript via [`colors.ts`](file:///home/adgator101/Desktop/Projects/Monvella/apps/mobile/src/theme/colors.ts).

### Token Persistence & Lifecycle
- **Storage (`token-storage.ts`):** Access and refresh tokens are persisted in `expo-secure-store` on native Android/iOS (with `localStorage` fallback on Expo Web).
- **Single-Flight Refresh (`api-client-core.ts` / `api-client.ts`):**
  - `authenticatedRequest()` attaches `Authorization: Bearer <accessToken>` from storage.
  - On `401 Unauthorized`, `refreshSessionSingleFlight()` shares one `inFlightRefresh` promise across concurrent callers so only a single `POST /v1/auth/refresh` rotation runs, preventing concurrent calls from triggering server-side reuse detection.
  - Successful rotation updates stored tokens and retries the failed request once.
  - Unrecoverable auth failure (`401` on refresh) clears stored tokens and invokes `onSessionExpired()`, returning the user to `/(auth)/welcome`.
  - Network failures (`statusCode === 0`) preserve stored tokens and surface a retryable offline/unreachable state (`RootNavigator` and `ProfileScreen`).
- **Session Restoration & Routing (`auth-context.tsx`, `app/_layout.tsx`):**
  - On launch, `AuthProvider` checks stored tokens and calls `GET /v1/users/me` (triggering single-flight refresh automatically if the access token has expired).
  - Unauthenticated users are routed to `/(auth)/welcome`; post-signup users step through `/(auth)/framework-picker` (local onboarding preference until `BudgetsModule` preference API is finalized); authenticated users access `/(tabs)` including the read-only [`ProfileScreen`](file:///home/adgator101/Desktop/Projects/Monvella/apps/mobile/app/(tabs)/profile.tsx).
- **Known Mobile Limitations:**
  - `Continue with Google` and `Forgot password?` controls present in the Figma auth screens display informational unavailable alerts (no OAuth or email reset flow is implemented).
  - Profile editing (`PATCH /v1/users/me`) remains deferred outside this phase.
  - Native Android APK execution (`expo run:android`) requires an Android SDK (`ANDROID_HOME`) and emulator or USB-debugging device.

---

## 11. Local Setup & Verification Instructions

1. **Environment Variables (`apps/api/.env` & `apps/mobile/.env`):**
   - Backend: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (each minimum 32 characters), `JWT_ACCESS_EXPIRES_IN_SECONDS` (default `900`), `REFRESH_TOKEN_TTL_DAYS` (default `30`), and `DATABASE_URL`.
   - Mobile: `EXPO_PUBLIC_API_URL` (`http://10.0.2.2:3000/v1` for Android emulator, `http://localhost:3000/v1` for local web).
2. **Apply Database Migrations & Generate Prisma Client:**
   ```bash
   pnpm db:migrate
   pnpm db:generate
   ```
3. **Typecheck, Build, and Run Automated Tests:**
   ```bash
   pnpm typecheck
   pnpm build:api
   pnpm test:api
   pnpm --filter @monvella/api test:e2e
   pnpm --filter @monvella/mobile test:e2e
   ```
4. **Manual Inspection:**
   - Start the API with `pnpm dev:api` (`http://localhost:3000/v1`, Swagger UI at `http://localhost:3000/docs`).
   - Run Expo web preview (`pnpm --filter @monvella/mobile start -- --web -c`) or Android dev build (`pnpm --filter @monvella/mobile android` with Android SDK + emulator/device).
