## Implementation Plan: Kancolle Clone (Current), Tentative Name: Deep Horizon

This file contains the detailed, current implementation plan and replaces outdated variants.

### 1) Final Architecture Decisions
1. Project structure: monorepo.
2. Gameplay model: strict server-authoritative progression and economy.
3. Backend: Node.js + TypeScript.
4. Database: PostgreSQL.
5. API: REST with OpenAPI contract docs.
6. Validation: Zod schemas used for runtime validation and shared typings.
7. Auth (alpha): username/password only, cookie-based server sessions.
8. Scheduler: dedicated worker process from day 1.
9. Hosting (alpha): self-hosted VPS.
10. Desktop future: Electron-first standalone .exe after web alpha stability.

### 2) Concrete Tech Stack
1. Frontend
- React 18
- Vite
- TanStack Query
- Zustand

2. Backend
- Fastify
- Zod
- OpenAPI generation
- Drizzle ORM + Drizzle Kit migrations

3. Infra and quality
- Vitest
- React Testing Library
- API integration tests
- Pino JSON logging
- PM2 process supervision
- Nginx + Let's Encrypt TLS
- GitHub Actions CI

### 3) Implementation Phases
1. Phase 0: Contract and policy lock
- Freeze API style, auth policy, worker policy, and desktop future direction.
- Define canonical timezone and daily reset schedule.
- Define idempotency-key strategy for settlement endpoints.

2. Phase 1: Monorepo bootstrap
- Create apps/client, apps/server, packages/shared, packages/config.
- Establish TypeScript configs, lint rules, format rules, and test commands.
- Configure local PostgreSQL and migration workflow.

3. Phase 2: Data model and persistence
- Create schema groups: users, sessions, rosters, ships, equipment, fleets, resources, world progress, expeditions, combat logs.
- Separate immutable game data from mutable player state.
- Enforce server-side timestamps for all timer-sensitive actions.

4. Phase 3: API surface (REST)
- Auth/session endpoints.
- Fleet/roster/equipment endpoints.
- Expedition and settlement endpoints.
- Combat settlement endpoints.
- PvP ticket/opponent snapshot endpoints.
- Publish OpenAPI spec and error schema.

5. Phase 4: Worker and timers
- Implement dedicated worker for expedition ticks and daily reset jobs.
- Add retry/backoff strategy and dead-letter logging.
- Ensure all reward writes are idempotent.

6. Phase 5: Frontend overlays and game loops
- Build overlay-driven SPA shell.
- Connect client to REST API with typed responses.
- Reconcile all reward-impacting state from server responses.

7. Phase 6: Hardening and alpha operations
- Rate limiting and replay protection.
- Backup and restore runbook.
- Deployment/rollback runbook.
- Economy anomaly checks and audit logs.

8. Phase 7: Desktop readiness (deferred)
- Keep UI shell-agnostic.
- Build and validate web artifact packaging assumptions for Electron.
- Do not implement desktop packaging until post-alpha stability criteria are met.

### 3.1) Phase 1 Execution Checklist (Strict)
This checklist is the required sequence for Phase 1. Do not skip steps.

1. Task: lock toolchain versions
- Command:
```bash
node -v
pnpm -v
```
- Done criteria:
	- Node.js is v20 LTS or newer.
	- pnpm is installed and working.

2. Task: initialize root workspace files
- Command:
```bash
pnpm init
pnpm pkg set private=true
pnpm pkg set "packageManager=pnpm@10"
pnpm pkg set "engines.node=>=20"
```
- Done criteria:
	- Root package.json exists.
	- Root package.json has private=true, packageManager, and engines.node.

3. Task: create monorepo folder structure
- Command:
```bash
mkdir apps
mkdir apps/client
mkdir apps/server
mkdir packages
mkdir packages/shared
mkdir packages/config
mkdir infra
mkdir infra/nginx
mkdir infra/pm2
mkdir docs
```
- Done criteria:
	- All directories exist exactly as listed.

4. Task: create workspace and TypeScript base config
- Files to create:
	- pnpm-workspace.yaml
	- tsconfig.base.json
	- .gitignore additions for env and build artifacts
- Done criteria:
	- Workspace includes apps/* and packages/*.
	- tsconfig.base.json compiles in strict mode.

5. Task: bootstrap client app (React + Vite)
- Command:
```bash
pnpm create vite apps/client --template react-ts
pnpm --filter ./apps/client add @tanstack/react-query zustand
pnpm --filter ./apps/client add -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```
- Done criteria:
	- apps/client starts with pnpm --filter ./apps/client dev.
	- Test runner is configured and can execute one sample test.

6. Task: bootstrap server app (Fastify + REST)
- Command:
```bash
cd apps/server && pnpm init
cd apps/server && pnpm add fastify zod @fastify/cookie @fastify/cors @fastify/rate-limit pino pino-pretty drizzle-orm postgres dotenv
cd apps/server && pnpm add @fastify/swagger @fastify/swagger-ui
cd apps/server && pnpm add -D typescript tsx vitest supertest @types/node
```
- Done criteria:
	- apps/server has a start script and bootable Fastify instance.
	- /health endpoint responds 200.
	- Swagger UI route renders from OpenAPI definitions.

7. Task: create shared contracts package
- Command:
```bash
cd packages/shared && pnpm init
cd packages/shared && pnpm add zod
cd packages/shared && pnpm add -D typescript
```
- Done criteria:
	- packages/shared exports at least one Zod schema and inferred TypeScript type.
	- Client and server both import from packages/shared successfully.

8. Task: add database migration tooling
- Command:
```bash
pnpm add -D -w drizzle-kit
```
- Files to create:
	- apps/server/drizzle.config.ts
	- apps/server/src/db/schema.ts
	- apps/server/src/db/client.ts
- Done criteria:
	- Migration generation command executes.
	- Migration apply command executes against local PostgreSQL.

9. Task: define root scripts for consistent workflows
- Required root scripts:
	- dev
	- build
	- test
	- lint
	- typecheck
	- db:generate
	- db:migrate
- Done criteria:
	- Each script runs from repository root.

10. Task: configure dedicated worker app skeleton (day 1)
- Files/folders to create:
	- apps/worker/package.json
	- apps/worker/src/main.ts
- Command:
```bash
cd apps/worker && pnpm init
cd apps/worker && pnpm add zod dotenv pino postgres drizzle-orm
cd apps/worker && pnpm add -D typescript tsx vitest @types/node
```
- Done criteria:
	- Worker process starts and logs heartbeat.
	- Worker can connect to PostgreSQL.

11. Task: set environment and secrets templates
- Files to create:
	- .env.example
- Required variables:
	- DATABASE_URL
	- SESSION_SECRET
	- APP_TIMEZONE
	- DAILY_RESET_HOUR_UTC
- Done criteria:
	- No real secrets committed.
	- Root example env file is sufficient to create service runtime env files.

12. Task: add CI baseline 
- File to create:
	- .github/workflows/ci.yml
- CI must run:
	- install
	- lint
	- typecheck
	- test
- Done criteria:
	- CI passes on initial Phase 1 branch.

13. Task: define Phase 1 acceptance test
- Manual checks:
	- Start client, server, and worker concurrently.
	- Call server /health and OpenAPI routes successfully.
	- Confirm client imports shared schema types.
	- Confirm server and worker both establish DB connection.
- Done criteria:
	- All checks pass in a clean clone of the repository.

### 3.2) Phase 1 Exit Criteria
Phase 1 is complete only when all conditions below are true:
1. Monorepo layout exists and matches the locked structure.
2. React client, Fastify API, and worker process all boot locally.
3. Shared Zod contracts are consumed in both client and server.
4. PostgreSQL migrations can be generated and applied.
5. Root scripts run for dev/build/test/typecheck/lint.
6. CI succeeds for lint, typecheck, and tests.
7. Environment templates are present and documented.

### 4) Readiness Checklist (Mismatch Prevention)
All boxes must be complete before implementation starts in each phase:

1. API contract readiness
- Endpoint naming/version strategy documented.
- Error schema documented.
- Pagination/filter conventions documented.

2. Auth readiness
- Password policy documented.
- Session TTL and invalidation policy documented.
- Account lockout/rate limit policy documented.

3. Worker readiness
- Retry/backoff policy documented.
- Failure handling and dead-letter approach documented.
- Idempotency key format and persistence documented.

4. Time/reset readiness
- Canonical timezone documented.
- Daily reset hour documented.
- DST handling documented.

5. Deployment readiness
- VPS baseline (OS, runtime versions) documented.
- Rollback steps documented and tested.
- Backup/restore cadence documented and tested.

### 5) Verification Strategy
1. Deterministic combat tests for phase transitions and reward outputs.
2. Expedition timing tests for active, offline, delayed-claim scenarios.
3. Migration rollback tests on staging.
4. Restart/recovery tests for API and worker to validate no duplicate settlement.
5. End-to-end flow tests from fleet edits to rewards persistence.

### 6) Scope Boundaries
1. Included now: web-first alpha implementation and operations plan.
2. Included now: constraints needed for future desktop packaging.
3. Excluded now: immediate native desktop packaging implementation.
4. Excluded now: monetization/payment architecture.

### 7) Repo References
1. planning
2. Plan.md
3. .github/copilot-instructions.md
4. docs/Foundation-Guide.md

