# ADR-003: Domain-Oriented Modular Monolith

## Status
Accepted

## Context
Monvella comprises seven closely interacting functional subsystems (user management, financial learning, budget planning, transactions, recurring payments, spending insights, and group-trip budgeting) developed as a final-year project by a single developer/small scope.

## Decision
Structure `apps/api` as a single NestJS modular monolith with isolated domain modules (`auth`, `users`, `transactions`, `budgets`, `recurring-payments`, `insights`, `learning`, `trips`) sharing PostgreSQL persistence via `PrismaModule`. Do not introduce microservices, Nx, or Turborepo.

## Consequences
- Strong domain boundaries without distributed-systems overhead.
- Authoritative server-side financial calculations across subsystems within a single deployable API.
