# User and Profile Management — Functional Requirements

**Status:** Revised for Authentication & Basic Profile Foundation (Week 1 Implementation + Subsystem Specification)  
**Subsystem:** User and Profile Management (`auth` & `users` modules)  
**Target Stack:** NestJS 11 (`apps/api`), Prisma 7 + PostgreSQL (`packages/database`), Shared Contracts (`packages/contracts`), Expo Mobile (`apps/mobile`)

---

## 1. Existing Foundation Baseline & Scope Boundary

Inspection of the repository confirms the following foundation is already established and reused without duplication:

- **API Core (`apps/api`):** Global `/v1` prefix, global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`), [`HttpExceptionFilter`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/common/filters/http-exception.filter.ts), CORS, and Swagger/OpenAPI at `/docs` with `.addBearerAuth()` in [`main.ts`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/main.ts).
- **Module Stubs:** [`AuthModule`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/modules/auth/auth.module.ts) and [`UsersModule`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/modules/users/users.module.ts) are registered in [`AppModule`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/app.module.ts).
- **Database (`packages/database`):** Framework-agnostic Prisma 7 setup with PostgreSQL adapter (`@prisma/adapter-pg`) and global [`PrismaService`](file:///home/adgator101/Desktop/Projects/Monvella/apps/api/src/prisma/prisma.service.ts).

### Subsystem Separation Rules

- **User Management (`auth` + `users`) owns:** Credential authentication, JWT access tokens, refresh-token rotation & server-side session lifecycle, user identity (`User`), minimal user profile (`UserProfile`), global authentication guard (`JwtAuthGuard`), `@Public()`, and `@CurrentUser()`.
- **Future Domain Subsystems own their own authorization & preferences:**
  - Personal resource ownership enforcement (`UM-FR-022`) is a **shared architectural requirement** enforced by each personal domain (`transactions`, `budgets`, `recurring-payments`, `insights`, `learning`) when implemented, using `currentUser.userId` from `@CurrentUser()`.
  - Collaborative trip membership authorization (`UM-FR-023`, `UM-FR-024`) belongs to the **Trips** subsystem (`TripsModule`), not `AuthModule` or `UsersModule`.
  - Budget-specific preferences (such as preferred budgeting framework or budget cycle start day) are **not** finalized here and belong to the **Budget Planning** subsystem design.
  - Learning progression state belongs to the **Learning** subsystem (`LearningModule`).

### Requirement Classification Legend

- **In Scope (This Week — Auth & Basic Profile Foundation):** Implemented and verified in this iteration.
- **In Scope (Next User Management Iteration):** Approved subsystem requirement, explicitly deferred from this week's implementation.
- **Pending Decision / Approval:** Requires explicit product/architecture decision before implementation.
- **Out of Initial Scope (Deferred):** Excluded from v1.

---

## 2. Functional Requirements

### Area A: Authentication & Session Management

#### `UM-FR-001` — User Registration `[In Scope — This Week]`
The system shall allow an unauthenticated user to register a new account using a unique email address, a password, and an initial display name.
- **Acceptance Criteria:**
  - Accepts `email`, `password`, and `displayName`.
  - Email is trimmed and normalized to lowercase before uniqueness validation and persistence.
  - Duplicate email registration returns HTTP `409 Conflict` with a structured error response.
  - Invalid or unknown payload properties return HTTP `400 Bad Request`.
  - On success, returns HTTP `201 Created` with `accessToken`, `expiresIn`, `refreshToken`, and non-sensitive `user` summary (auto-login).

#### `UM-FR-002` — Password Complexity and Bounds `[In Scope — This Week]`
The system shall enforce minimum length, non-blank content, and maximum length bounds on passwords.
- **Acceptance Criteria:**
  - Passwords shorter than 8 characters, longer than 128 characters, or containing only whitespace are rejected with HTTP `400 Bad Request`.
  - Upper bound (`128` characters) prevents CPU/memory exhaustion during password hashing.

#### `UM-FR-003` — Secure Password Hashing and Non-Exposure `[In Scope — This Week]`
The system shall store passwords solely as salted cryptographic hashes and never expose password hashes or token secrets in responses or logs.
- **Acceptance Criteria:**
  - Plaintext passwords are never stored in the database or written to logs.
  - Passwords are hashed with Argon2id and verified in constant time against the stored salted hash.
  - API responses never include `passwordHash`, `refreshTokenHash`, or `previousTokenHash`.

#### `UM-FR-004` — User Login `[In Scope — This Week]`
The system shall authenticate an active user by normalized email and password and issue a new session's token pair.
- **Acceptance Criteria:**
  - Valid credentials create a persisted `AuthSession` row and return HTTP `200 OK` with `{ accessToken, expiresIn, refreshToken, user }`.
  - Multiple concurrent sessions per user are permitted (one `AuthSession` per login).
  - Unknown email, wrong password, or inactive account returns HTTP `401 Unauthorized` with a uniform generic message (`"Invalid email or password"`) to prevent user enumeration.

#### `UM-FR-005` — Access Token Generation and Validation `[In Scope — This Week]`
The system shall issue short-lived signed JWT access tokens and validate them on every protected request.
- **Acceptance Criteria:**
  - Signed JWT includes `sub` (user ID), `sid` (session ID), `iat`, and `exp` claims.
  - Protected routes read the token from `Authorization: Bearer <token>`.
  - Missing, malformed, expired, or invalidly signed tokens return HTTP `401 Unauthorized`.

#### `UM-FR-006` — Refresh Token Issuance and Hashed Persistence `[In Scope — This Week]`
The system shall issue a high-entropy refresh token bound to a server-side `AuthSession` and persist only its cryptographic hash.
- **Acceptance Criteria:**
  - Refresh token is a signed JWT (`type: 'refresh'`, `sub`, `sid`, unique `jti`, `exp`) verified via `@nestjs/jwt` with a dedicated refresh secret.
  - Only the Argon2id hash (`refreshTokenHash`) and session metadata (`userId`, `expiresAt`, `revokedAt`, `lastUsedAt`) are persisted in PostgreSQL.

#### `UM-FR-007` — Refresh Token Rotation `[In Scope — This Week]`
The system shall rotate the refresh token on every valid refresh request, issuing a new access/refresh pair and invalidating the previous refresh token.
- **Acceptance Criteria:**
  - Rotation uses an atomic conditional database update (`WHERE id = sessionId AND revokedAt IS NULL AND expiresAt > now() AND refreshTokenHash = presentedHash`) so concurrent requests with the same token cannot both succeed.
  - Expired, missing, or revoked sessions return HTTP `401 Unauthorized`.

#### `UM-FR-008` — Refresh Token Reuse Detection `[In Scope — This Week]`
The system shall detect replay of an already-rotated refresh token and revoke the affected session.
- **Acceptance Criteria:**
  - When a refresh request presents a secret matching `previousTokenHash` on an active session, the system revokes that session (`revokedAt = now()`) in a committed write before returning HTTP `401 Unauthorized`.
  - Subsequent refresh attempts on that revoked session fail with HTTP `401 Unauthorized`.

#### `UM-FR-009` — Logout (Current Session Revocation) `[In Scope — This Week]`
The system shall allow an authenticated user to revoke their current session.
- **Acceptance Criteria:**
  - `POST /v1/auth/logout` requires a valid Bearer access token, extracts `currentUser.sessionId`, sets `revokedAt = now()` on that `AuthSession`, and returns HTTP `204 No Content`.
  - Any subsequent `POST /v1/auth/refresh` using that session's refresh token returns HTTP `401 Unauthorized`.
  - Revoking the current session does not revoke other independent sessions belonging to the user.

#### `UM-FR-010` — Global Session Revocation ("Logout All Devices") `[Pending Decision / Approval]`
Allowing an authenticated user to revoke all active sessions across devices (`POST /v1/auth/logout-all`) is excluded from this week's implementation pending explicit approval.

#### `UM-FR-011` — Active Session Listing & Remote Revocation `[Out of Initial Scope — Deferred]`
Listing active device sessions and selectively revoking individual remote sessions is deferred outside v1.

#### `UM-FR-012` — Authentication Endpoint Rate Limiting `[Pending Decision / Approval]`
IP/client throttling on `/v1/auth/*` endpoints (`@nestjs/throttler`) is excluded from this week's implementation pending explicit approval.

#### `UM-FR-013` — Authenticated Password Change `[Pending Decision / Approval]`
Allowing an authenticated user to update their password (`PATCH /v1/users/me/password`) is deferred from this week's implementation pending approval.

#### `UM-FR-014` — Password Recovery, Email Verification, Social Login & MFA `[Out of Initial Scope — Deferred]`
Self-service forgot-password/reset via email or OTP, email verification, OAuth/social login, and MFA are excluded from initial scope because no outbound email/SMS infrastructure exists.

---

### Area B: Profile Management

#### `UM-FR-015` — Atomic Initial Profile Creation `[In Scope — This Week]`
The system shall atomically create an initialized minimal user profile whenever a new user registers.
- **Acceptance Criteria:**
  - `User` and `UserProfile` are created inside a single Prisma database transaction so no `User` exists without a `UserProfile`.
  - Initial `UserProfile` populates `displayName` from registration input and initializes `preferredCurrency` to `'NPR'`.

#### `UM-FR-016` — View Own Basic Profile `[In Scope — This Week]`
The system shall allow an authenticated user to retrieve their own identity and basic profile information.
- **Acceptance Criteria:**
  - `GET /v1/users/me` returns `{ id, email, displayName, preferredCurrency, createdAt, updatedAt }`.
  - Unauthenticated requests return HTTP `401 Unauthorized`.
  - Credential hashes and session tokens are never returned.

#### `UM-FR-017` — Update Own Profile `[In Scope — Next User Management Iteration]`
Allowing an authenticated user to update allowed profile fields (`displayName`) via `PATCH /v1/users/me` is deferred to the follow-up User Management iteration after initial profile field decisions are finalized.
- **Acceptance Criteria (when scheduled):**
  - Only explicitly allowlisted profile fields may be mutated; immutable fields (`id`, `email`, `preferredCurrency` if fixed, `status`) are rejected with `400 Bad Request`.

#### `UM-FR-018` — Personal Data Minimization `[In Scope — This Week]`
The system shall collect only the minimum personal fields required for authentication and basic profile display.
- **Acceptance Criteria:**
  - Initial user/profile models store only `email`, `passwordHash`, `displayName`, and `preferredCurrency` (`'NPR'`).
  - No phone numbers, physical addresses, national IDs, dates of birth, bank credentials, or budget-framework preferences are collected.

#### `UM-FR-019` — Account Deactivation / Deletion `[Pending Decision / Approval]`
Self-service account deactivation or deletion (`DELETE /v1/users/me`) is excluded from this week's implementation pending decision on soft deactivation vs. deferral.

---

### Area C: User-Specific Data Access (Shared Architectural Requirement)

> **Architectural Note:** User Management delivers the authentication primitives (`UM-FR-020`, `UM-FR-021`) this week. Resource-level ownership (`UM-FR-022`) and collaborative membership (`UM-FR-023`, `UM-FR-024`) are architectural requirements to be implemented inside each respective domain module (`transactions`, `budgets`, `recurring-payments`, `insights`, `learning`, `trips`) when developed.

#### `UM-FR-020` — Fail-Closed Authentication by Default `[In Scope — This Week]`
The system shall deny unauthenticated access to all API routes by default unless explicitly marked public.
- **Acceptance Criteria:**
  - Global `JwtAuthGuard` protects all controllers by default.
  - Only routes annotated with `@Public()` (`/v1/health`, `/v1/auth/register`, `/v1/auth/login`, `/v1/auth/refresh`) are accessible without a Bearer access token.

#### `UM-FR-021` — Authoritative Identity Derivation `[In Scope — This Week]`
The system shall derive the acting `userId` exclusively from the verified JWT access token on the server.
- **Acceptance Criteria:**
  - Controllers obtain `{ userId, sessionId }` solely from `@CurrentUser()` populated by `JwtAuthGuard`.
  - Client-supplied user identifiers in payloads or query strings are never used to determine resource ownership.

#### `UM-FR-022` — Personal Resource Ownership Enforcement `[Shared Architectural Requirement — Implemented Per Domain]`
Each personal domain module (`transactions`, `budgets`, `recurring-payments`, `insights`, `learning`) shall enforce user ownership at the service and Prisma query level when developed.
- **Acceptance Criteria:**
  - All reads, updates, and deletes on personal records scope queries by `userId = currentUser.userId`.
  - Accessing another user's resource ID fails deterministically without leaking or mutating that record.

#### `UM-FR-023` — Collaborative Trip Membership Isolation `[Trips Subsystem Responsibility]`
The `Trips` subsystem shall authorize shared trip access via explicit trip membership rather than single-user ownership, without exposing members' personal financial records.
- **Acceptance Criteria:**
  - Implemented inside `TripsModule` using `currentUser.userId` from `@CurrentUser()` when Trips is developed.
  - Shared trip membership grants zero access to co-members' personal profiles, transactions, budgets, recurring commitments, or learning records.

#### `UM-FR-024` — Minimal Co-Member Identity Projection `[Trips Subsystem Responsibility]`
When referencing trip participants, `TripsModule` shall project only minimal non-sensitive user attributes (`userId`, `displayName`) obtained via a narrow `UsersService` lookup contract.
