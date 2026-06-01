# Foundation Guide

This document explains the current project foundation so future sessions can quickly understand what each piece does and why it exists.

Quick companion:

- `docs/Start-Here.md` for minimal setup/boot/troubleshooting steps.

## 1) Big Picture

This repository is a pnpm monorepo with three runtime apps and shared contracts:

- `apps/client`: browser UI (React + Vite)
- `apps/server`: REST API (Fastify)
- `apps/worker`: background jobs/timers
- `packages/shared`: shared schemas and TypeScript types

Core design principle:

- Server-authoritative game state and economy.

## 2) Why There Are Multiple `package.json` Files

In a monorepo, each app/package has different responsibilities and dependencies.

- Root `package.json`
  - Workspace-level scripts (`dev`, `build`, `test`, `typecheck`, `db:*`)
  - Tooling dependencies used across workspace (eslint, prettier, drizzle-kit)
- `apps/client/package.json`
  - Browser/UI dependencies and scripts
- `apps/server/package.json`
  - API, validation, DB, and auth-related dependencies and scripts
- `apps/worker/package.json`
  - Background processing and DB dependencies and scripts
- `packages/shared/package.json`
  - Shared schema/type package consumed by client and server

This separation avoids dependency sprawl and lets each runtime stay focused.

## 3) Why There Are Multiple `tsconfig.json` Files

TypeScript settings differ by runtime target.

- Browser app (`client`) and Node apps (`server`/`worker`) have different compile/runtime expectations.
- A shared base config (`tsconfig.base.json`) centralizes common strictness rules.
- Per-package `tsconfig.json` files override only what differs.

Mental model:

- Base config = default policy
- Per-package config = local exceptions/output rules

## 4) Environment File Strategy (Simplified)

Current strategy:

- Keep one canonical template at root: `.env.example`
- Keep real runtime env files per service as needed (`apps/server/.env`, `apps/worker/.env`)
- Do not commit real secrets

How to use:

1. Copy root `.env.example` values into service runtime `.env` files.
2. Change secrets/passwords for your machine.
3. Keep `.env.example` as documentation for required variables.

## 5) Core Tooling and What It Does

### Workspace and build

- `pnpm` (workspaces)
  - Manages all packages in one repo with dependency linking and filtering.
- `TypeScript`
  - Static type checking and compilation.
- `tsx`
  - Runs TypeScript directly in dev for Node apps without manual compile steps.

### Client stack

- `react`, `react-dom`
  - UI framework.
- `vite`
  - Fast dev server and frontend build tool.
- `@tanstack/react-query`
  - Server state fetching, caching, and request lifecycle management.
- `zustand`
  - Lightweight client-side UI state store.

### Server stack

- `fastify`
  - High-performance Node web framework for API endpoints.
- `@fastify/cors`
  - CORS handling for browser requests.
- `@fastify/cookie`
  - Cookie parsing/serialization for session-based auth.
- `@fastify/rate-limit`
  - Basic abuse protection per route/IP.
- `@fastify/swagger`, `@fastify/swagger-ui`
  - OpenAPI document generation and docs UI endpoint.
- `@fastify/sensible`
  - HTTP error handling
- `zod`
  - Runtime schema validation and type inference.
- `dotenv`
  - Loads environment variables from `.env` files.
- `pino`, `pino-pretty`
  - Structured logging and readable local logs.

### Database stack (Drizzle and related)

- `postgres`
  - PostgreSQL driver used to open DB connections from Node.
- `drizzle-orm`
  - Type-safe ORM/query layer on top of SQL and the DB driver.
- `drizzle-kit`
  - CLI migration tool for schema changes.

Drizzle in plain terms:

1. `drizzle-orm` is the runtime library your code uses to define tables and run queries.
2. `drizzle-kit` is the CLI that compares schema definitions and generates migration SQL files.
3. `postgres` is the transport driver that actually talks to PostgreSQL.

Relevant files:

- `apps/server/src/db/schema.ts`: table definitions
- `apps/server/src/db/client.ts`: DB client/connection setup
- `apps/server/drizzle.config.ts`: migration tool config
- `apps/server/drizzle/`: generated migration SQL

### Quality and automation

- `vitest`
  - Test runner for Node and frontend packages.
- `eslint`
  - Linting for code quality and consistency.
- `prettier`
  - Code formatting.
- `.github/workflows/ci.yml`
  - CI workflow running install/lint/typecheck/test.

## 6) Current Runtime Entry Points

- API server entry: `apps/server/src/main.ts`
  - Includes:
    - `GET /health`
    - `GET /docs` (Swagger UI)
    - `GET /api/fleets/placeholder`
- Worker entry: `apps/worker/src/main.ts`
  - Heartbeat loop with DB connectivity check.
- Client entry: Vite app under `apps/client/src`.

## 7) Commands You Will Use Often

From repo root:

- `pnpm dev` (runs all package dev scripts that exist)
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm db:generate`
- `pnpm db:migrate`

VS Code launch profiles are in `.vscode/launch.json`.

## 8) Foundation Boundaries (So You Know What Is Not Built Yet)

Built now:

- Monorepo structure
- Basic API/worker/client bootstraps
- Shared schema package
- Initial DB schema/migration tooling
- OpenAPI docs route and placeholder fleet endpoint

Not built yet:

- Full auth/session workflows
- Real fleet/combat/progression systems
- Worker job policies (retry/dead-letter/idempotency persistence)
- Production deployment hardening and runbooks

## 9) Quick FAQ

Q: Could we reduce file count?

- Yes for docs/env templates (done with single root `.env.example`).
- Not much for package/tsconfig files without losing monorepo clarity and runtime isolation.

Q: Why not one giant app?

- Splitting client/server/worker now avoids painful refactors later when jobs, timers, and API concerns grow.

Q: Is Drizzle mandatory?

- No, but it matches current goals: type-safe schema/querying with explicit SQL migrations and low runtime overhead.
