# User and Profile Management — Scope Triage & Decisions

**Status:** Essential Week-1 Decisions Resolved; Non-Blocking Subsystem Decisions Recorded  
**Purpose:** Document decisions adopted for the Week 1 authentication & basic profile foundation while preserving unresolved decisions for subsequent iterations without blocking progress.

---

## 1. Requirement Scope Triage

### A. In Scope — This Week (Authentication & Basic Profile Foundation)

| ID | Capability | Notes |
|---|---|---|
| `UM-FR-001` | User registration (`email`, `password`, `displayName`) | Auto-login token issuance (`ED-05`) |
| `UM-FR-002` | Password length (8–128) & non-blank validation | Prevents trivial passwords & hashing DoS |
| `UM-FR-003` | Salted `Argon2id` hashing & zero secret exposure | Constant-time verification via `argon2` (`argon2id`) |
| `UM-FR-004` | User login with uniform `401` failure | Supports multiple concurrent `AuthSession`s |
| `UM-FR-005` | Short-lived JWT access token (`15m`) & validation | Signed via `@nestjs/jwt` |
| `UM-FR-006` | Long-lived JWT refresh token (`30d`) + Argon2id hash storage | `{ sub, sid, jti, type: 'refresh' }` signed via `@nestjs/jwt` |
| `UM-FR-007` | Atomic refresh token rotation | Conditional DB update prevents concurrent double-rotation |
| `UM-FR-008` | Refresh token reuse detection | Committed revocation of `AuthSession` on replay |
| `UM-FR-009` | Current-session logout (`POST /v1/auth/logout`) | Authenticated Bearer request revoking `currentUser.sessionId` |
| `UM-FR-015` | Atomic `User` + `UserProfile` creation | Prisma interactive `$transaction` + DB unique FK |
| `UM-FR-016` | Retrieve own basic profile (`GET /v1/users/me`) | Returns minimal non-sensitive profile |
| `UM-FR-018` | Data minimization (`displayName`, `preferredCurrency = 'NPR'`) | No budget preferences or unnecessary PII |
| `UM-FR-020` | Global fail-closed `JwtAuthGuard` + `@Public()` | Protects all non-public endpoints by default |
| `UM-FR-021` | Authoritative `userId` via `@CurrentUser()` | Derived solely from verified JWT `sub` |

### B. Scheduled Next / Pending Decision (Does Not Block Week 1)

| ID | Capability | Status / Owner |
|---|---|---|
| `UM-FR-017` | Profile editing (`PATCH /v1/users/me`) | Next User Management iteration (after profile field approval) |
| `UM-FR-010` | Global logout (`POST /v1/auth/logout-all`) | Pending Decision (`OD-03`) |
| `UM-FR-012` | Auth rate limiting (`@nestjs/throttler`) | Pending Decision (`OD-04`) |
| `UM-FR-013` | Authenticated password change (`PATCH /v1/users/me/password`) | Pending Decision (`OD-01`) |
| `UM-FR-019` | Account deactivation (`DELETE /v1/users/me`) | Pending Decision (`OD-02`) |
| `UM-FR-022` | Personal resource query-level ownership scoping | Shared architectural requirement implemented by each domain when built |
| `UM-FR-023`, `UM-FR-024` | Collaborative trip membership & minimal co-member projection | Owned by `TripsModule` when Trips subsystem is built |

### C. Deferred Outside Initial Scope

- `UM-FR-014`: Password recovery/reset via email or OTP, email verification, social OAuth, MFA.
- `UM-FR-011`: Active device session listing and remote per-session revocation UI.
- Profile avatars, social usernames/friend lists, biometric/PIN lock (mobile client concern).

---

## 2. Essential Decisions Resolved for Week 1 Foundation

| Decision ID | Topic | Adopted Choice | Rationale |
|---|---|---|---|
| `ED-01` | **Password & Token Hashing** | `argon2` (`argon2id`) | Unified OWASP-recommended memory-hard KDF for both passwords and refresh token secrets; verified compatible with Node.js 26 Native ESM |
| `ED-02` | **JWT Library** | `@nestjs/jwt` (`JwtModule.registerAsync` + `JwtService`) | Standard NestJS 11 DI integration; signs & verifies both access and refresh JWTs with separate secrets and `type` claims |
| `ED-03` | **Token Lifecycle** | `15m` stateless HS256 JWT access token + `30d` HS256 JWT refresh token stored as Argon2id hash | Balances short-lived access exposure with revocable server-side sessions and $O(1)$ indexed session lookup via `sid` claim |
| `ED-04` | **Concurrency & Reuse Detection** | Atomic conditional `updateMany` on `refreshTokenHash` + committed session revocation when `previousTokenHash` matches | Prevents two parallel refresh requests from minting conflicting tokens and revokes compromised sessions even if an exception is thrown afterward |
| `ED-05` | **Concurrent Sessions & Registration** | Multiple concurrent sessions allowed; `POST /v1/auth/register` performs auto-login and returns tokens + user summary | Supports testing across emulator/physical devices and provides smooth mobile onboarding without an extra login round-trip |
| `ED-06` | **Logout Semantics** | `POST /v1/auth/logout` is protected by `JwtAuthGuard` and revokes `currentUser.sessionId` (`204 No Content`) | Ensures only the authenticated session owner can revoke their session without transmitting refresh tokens on logout; blocks all future refreshes for that session |
| `ED-07` | **Initial Profile Fields** | `displayName` + `preferredCurrency` (default `'NPR'`, non-editable in Week 1) | Strictly minimal; avoids locking in `BudgetsModule` preferences (`preferredBudgetFramework`, `monthlyBudgetStartDay`) or unvalidated fields (`timezone`) prematurely |

---

## 3. Unresolved Decisions Carried Forward (Non-Blocking)

### `OD-01` — Password Change & Password Recovery
- **Context:** Self-service email password reset (`UM-FR-014`) remains deferred due to lack of email/SMTP infrastructure. Authenticated password change (`PATCH /v1/users/me/password`) requires no email channel.
- **Decision Needed:** Approve adding `PATCH /v1/users/me/password` (with optional revocation of other sessions) in the follow-up User Management sprint.

### `OD-02` — Account Deactivation vs. Deletion
- **Context:** `User.status` (`ACTIVE | DEACTIVATED`) is included in the schema now so future deactivation does not break foreign keys (e.g., future `Trip` expense payer history). However, no deactivation endpoint is exposed yet.
- **Decision Needed:** Confirm whether `DELETE /v1/users/me` should trigger soft deactivation (`DEACTIVATED` + revoke all sessions) in a later sprint or stay excluded from v1.

### `OD-03` — Global Logout (`logout-all`)
- **Context:** Revoking all sessions for `currentUser.userId` is straightforward (`updateMany` on `AuthSession`), but was held out of Week 1 unless explicitly approved.
- **Decision Needed:** Approve `POST /v1/auth/logout-all` for the next User Management iteration.

### `OD-04` — Authentication Rate Limiting (`@nestjs/throttler`)
- **Context:** Throttling `/v1/auth/login`, `/v1/auth/register`, and `/v1/auth/refresh` protects against brute-force attempts at the API layer.
- **Decision Needed:** Approve adding `@nestjs/throttler` in the next hardening pass vs. delegating to reverse proxy/gateway.

### `OD-05` — Profile Editing Scope & Budget Preferences Boundary
- **Context:** `PATCH /v1/users/me` is deferred until `BudgetsModule` is designed so budget preferences are placed in the right module (`UserProfile` vs. `BudgetSettings`).
- **Decision Needed:** Confirm whether `PATCH /v1/users/me` in the next sprint should edit `displayName` only (keeping `preferredCurrency` fixed to `'NPR'`).

### `OD-06` — Cross-User Access HTTP Status (`404` vs. `403`)
- **Context:** When future domain modules (`transactions`, `budgets`, `recurring-payments`) enforce `UM-FR-022`, querying `WHERE id = :id AND userId = :userId` yields `404 Not Found` (prevents resource ID enumeration), whereas fetching by `id` then comparing `userId` yields `403 Forbidden`.
- **Decision Needed:** Standardize on `404` (recommended) or `403` across all personal domain modules before implementing `TransactionsModule` / `BudgetsModule`.

### `OD-07` — Collaborative Trip Member Lookup (`TripsModule`)
- **Context:** Future `TripsModule` will need a narrow way to add co-members without building a public user directory.
- **Decision Needed:** Confirm whether exact `email` lookup (`UsersService.findSummaryByEmail`) is sufficient for Trips, or if a handle/invite code is preferred.

### `OD-08` — Learning Progression Ownership Boundary
- **Context:** Confirm keeping `UsersModule` limited to identity/profile while `LearningModule` owns lesson/quiz progression linked via `userId`.
