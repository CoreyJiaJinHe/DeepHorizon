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

### 3.3) Phase 2 Execution Plan (Data Model and Persistence)
Phase 2 objective:

1. Move from bootstrap schema to a production-shaped data model for account state, fleet state, progression state, and timer state.
2. Preserve strict server authority by keeping all mutable gameplay state in PostgreSQL.

Planned sequence:

1. Milestone 2.1: Schema layering and naming standards
- Define table naming and key conventions before adding new entities.
- Lock shared columns for mutable state tables:
	- `created_at`
	- `updated_at`
	- optional `deleted_at` where soft delete is needed.
- Deliverable:
	- schema convention notes committed in docs.

2. Milestone 2.2: Identity and session persistence
- Add session persistence model to support cookie session lifecycle.
- Add account lockout and session invalidation support fields.
- Deliverables:
	- new session-related tables and indexes.
	- migration SQL generated and applied.

3. Milestone 2.3: Fleet and roster core
- Add minimum persistent core for:
	- player roster entries
	- fleet definitions
	- fleet membership ordering
- Deliverables:
	- normalized tables for roster and fleet composition.
	- constraints preventing invalid duplicate membership.

4. Milestone 2.4: Equipment ownership and assignment
- Add equipment inventory table and assignment relation to roster slots.
- Add uniqueness constraints to prevent one item being assigned to multiple slots simultaneously.
- Deliverables:
	- equipment ownership model.
	- assignment integrity constraints.

4.1. Milestone 2.4b: Preset systems (separate from active fleets)
- Add separate preset tables for reusable saved compositions.
- Presets are not active deploy fleets and must not reuse active fleet tables.
- Required preset domains:
	- fleet composition presets (save/load into one of ten active fleets)
	- ship equipment presets (save/load equipment set per ship unit type)
- Deliverables:
	- dedicated preset tables and relations.
	- loading logic can project preset data into active fleet/ship assignment tables.

4.2. Milestone 2.4c: Base-building capacity limits for presets
- Add persistence for player base-building progression variables that determine preset capacity.
- Preset counts are constrained by these variables, not hardcoded constants.
- Deliverables:
	- base-building state model for capacity.
	- service-layer limit enforcement using capacity variables.

5. Milestone 2.5: Economy and progression baseline
- Add persistent resources table keyed per account.
- Add world/progression checkpoint table for operation/node unlock tracking.
- Deliverables:
	- resources model with non-negative constraints.
	- progression state model.

6. Milestone 2.6: Expedition/timer persistence
- Add expedition run table to support worker-driven timer completion.
- Include idempotency-friendly completion marker fields.
- Deliverables:
	- expedition runtime state model.
	- indexes for active run polling.

7. Milestone 2.7: Audit and consistency anchors
- Add basic audit event table for economy-impacting actions.
- Include source/action metadata and timestamp.
- Deliverables:
	- append-only audit table.
	- initial indexes for action/date lookup.

Phase 2 required commands per migration step:

```bash
pnpm db:generate
pnpm db:migrate
```

Phase 2 verification checklist:

1. `pnpm db:generate` reports expected migrations only.
2. `pnpm db:migrate` applies cleanly on current local DB.
3. Re-running `pnpm db:migrate` is a no-op.
4. Drizzle Studio confirms expected tables, FKs, and indexes.
5. No mutable gameplay state remains hardcoded in route handlers.

### 3.4) Phase 2 Exit Criteria
Phase 2 is complete only when all conditions below are true:

1. Session, roster, fleet, equipment, resources, progression, and expedition persistence tables exist.
2. Core integrity constraints and indexes are implemented for ownership/assignment/state consistency.
3. Audit event table exists for economy-impacting events.
4. All new schema changes are migration-managed with clean re-run behavior.
5. Shared domain types are updated to match persisted models where applicable.

### 3.4.1) Phase 2.1 Migration Ticket (Immediate Next Step)
Ticket goal:

1. Deliver the full Phase 2.1 core schema baseline so Phase 2 and Phase 3 features can be implemented without structural rework.
2. Ensure all foundational table groups from the Phase 2 plan are present with correct ownership and references.

Scope boundary:

1. Include core schema groups required by the Phase 2 plan: users, sessions, rosters, ships, equipment, fleets, resources baseline, and world progression baseline.
2. Include both immutable content templates and mutable player-state tables.
3. Preset-specific rules remain governed by section 3.4.2.
4. Defer expedition runtime and combat-log depth to later milestones after core schema is stable.

Tables to add in this ticket:

1. Identity and sessions
- `users` (already present, validate compatibility with upcoming references)
- `user_sessions`
  - Purpose: session persistence for cookie auth lifecycle and invalidation.
  - Minimum columns: `id`, `user_id`, `session_token_hash`, `created_at`, `expires_at`, `revoked_at`.
  - Minimum indexes: unique token hash, user index, expires_at index.

2. Ship content templates
- `ship_class_slot_rules`
  - Purpose: class-level slot min/max rules.
- `ship_templates`
  - Purpose: stable ship template identity and class metadata.
- `ship_template_equipment_slots`
  - Purpose: slot-indexed unlock model (`unlock_level`) per ship template.

3. Equipment content templates
- `equipment_templates`
  - Purpose: stable equipment identity and baseline behavior.
- `equipment_template_stats`
  - Purpose: sparse stat storage by key.
- `equipment_template_tags`
  - Purpose: categorical filter tags.
- `equipment_template_upgrade_stats`
  - Purpose: stat deltas by upgrade level.

4. Player-owned state
- `roster_entries`
  - Purpose: player-owned ship instances referencing ship templates.
  - Minimum columns: `id`, `user_id`, `ship_template_id`, `level`, `locked`, `created_at`, `updated_at`.
  - Minimum indexes/constraints: level check, user index, user+template index.
- `player_equipment`
  - Purpose: player-owned equipment instances referencing equipment templates.
  - Minimum columns: `id`, `user_id`, `equipment_template_id`, `upgrade_level`, `is_locked`, `created_at`, `updated_at`.
  - Minimum indexes/constraints: upgrade bounds, user index, template index.

5. Active fleet state
- `fleets`
  - Purpose: active fleet metadata per user.
  - Minimum columns: `id`, `user_id`, `name`, `sort_order`, `is_locked`, `created_at`, `updated_at`.
  - Minimum indexes/constraints: unique (`user_id`, `sort_order`), user index.
- `fleet_members`
  - Purpose: active fleet composition and slot order.
  - Minimum columns: `id`, `fleet_id`, `roster_entry_id`, `slot_index`, `created_at`.
  - Minimum indexes/constraints: unique (`fleet_id`, `slot_index`), unique (`roster_entry_id`), slot bounds.

6. Baseline resources and progression (minimal but present)
- `player_resources`
  - Purpose: current resource balances with non-negative checks.
- `player_progression`
  - Purpose: world/operation unlock checkpoint baseline.

Dependency order for implementation:

1. `users`
2. ship and equipment template tables
3. `user_sessions`
4. `roster_entries` and `player_equipment`
5. `fleets` and `fleet_members`
6. `player_resources` and `player_progression`

Implementation files to modify:

1. `apps/server/src/db/schema.ts`
2. `apps/server/src/db/schema/users.ts`
3. `apps/server/src/db/schema/ships.ts`
4. `apps/server/src/db/schema/equipment.ts`
5. `apps/server/src/db/schema/player-equipment.ts`
6. `apps/server/src/db/schema/fleets.ts`
7. new schema modules for sessions, roster, resources, and progression
8. generated migration under `apps/server/drizzle/`

Execution steps:

1. Finalize schema definitions and cross-table references.
2. Get schema signoff.
3. Run:

```bash
pnpm db:generate
pnpm db:migrate
```

3. Validate in Drizzle Studio:
- table list includes all Phase 2.1 groups listed above.
- FK links are present and ownership chain is valid (`users` -> player-owned tables).
- unique and check constraints are present for slots, levels, and upgrade bounds.

Ticket acceptance criteria:

1. Migration applies cleanly on current local DB.
2. Re-running `pnpm db:migrate` is a no-op.
3. Template tables support ship/equipment definitions and upgrade metadata.
4. Player-owned ship/equipment tables are present and reference templates correctly.
5. Fleet membership uniqueness prevents duplicate slot occupancy and duplicate ship assignment.
6. Baseline resources/progression tables exist with required constraints.
7. No existing Phase 1 table or route behavior regresses.

Out-of-scope for this ticket:

1. Expedition runtime settlement logic and timer orchestration.
2. Combat event logs and replay-depth storage.
3. Full endpoint implementation logic (schema only in this ticket).

### 3.4.2) Preset and Capacity Data Model Rules (Locked)
These rules are locked for implementation and must be preserved across migrations and API design.

1. Active fleets and presets are separate domains
- Active deploy/loadout fleets remain in active fleet tables (`fleets`, `fleet_members`).
- Presets use separate tables and never share rows with active fleet tables.

2. Fleet preset tables
- `fleet_presets`
	- one row per saved fleet preset owned by a player.
	- includes `user_id`, `name`, and ordering metadata.
- `fleet_preset_members`
	- ordered preset membership rows linked to `fleet_presets`.
	- stores template/instance references needed to reconstruct composition.

3. Ship equipment preset tables
- `ship_equipment_presets`
	- one row per saved equipment preset owned by a player.
	- can be keyed by ship template compatibility rules.
- `ship_equipment_preset_items`
	- slot-indexed equipment rows for each equipment preset.

4. Base-building-driven capacity limits
- Add a progression/capacity table (or capacity columns in base progression table) that tracks preset slot capacity.
- Required variables:
	- `fleet_preset_capacity`
	- `ship_equipment_preset_capacity`
- Preset creation must be blocked when count exceeds capacity.

5. Ownership and integrity constraints
- Every preset and preset item row must be owned by exactly one player (`user_id` ownership chain).
- Preset item slot uniqueness is required:
	- unique (`fleet_preset_id`, `slot_index`)
	- unique (`ship_equipment_preset_id`, `slot_index`)
- Presets remain reusable snapshots and must not auto-mutate active assignments unless player executes load action.

6. Load behavior contract
- Loading a fleet preset writes into active fleet tables only for selected target fleet.
- Loading a ship equipment preset writes into active ship equipment assignment tables only for selected ship instance.
- Load operations must run transactionally and fail atomically if any slot validation fails.

### 3.5) Phase 3 Execution Plan (REST API Surface)
Phase 3 objective:

1. Replace placeholder endpoints with real persistence-backed REST endpoints.
2. Enforce validation at API boundaries and keep OpenAPI contract in sync.

Planned sequence:

1. Milestone 3.1: API error and response baseline
- Define standard error envelope and success envelope conventions.
- Apply conventions to existing `/health` and fleet endpoints.
- Deliverables:
	- common response shape documented and implemented.

2. Milestone 3.2: Auth/session endpoints
- Implement registration/login/logout/me endpoints.
- Bind endpoints to session persistence tables.
- Deliverables:
	- working auth flow with cookie session lifecycle.
	- session invalidation endpoint behavior.

3. Milestone 3.3: Fleet and roster endpoints (first real gameplay slice)
- Replace fleet placeholder with real DB-backed endpoints.
- Minimum endpoints:
	- `GET /api/fleets`
	- `POST /api/fleets`
	- `PATCH /api/fleets/:fleetId`
	- `PUT /api/fleets/:fleetId/members`
- Deliverables:
	- persistence-backed fleet CRUD and membership management.

3.1. Milestone 3.3b: Fleet preset endpoints
- Add preset CRUD and load endpoints separate from active fleet routes.
- Minimum endpoints:
	- `GET /api/fleet-presets`
	- `POST /api/fleet-presets`
	- `PATCH /api/fleet-presets/:presetId`
	- `DELETE /api/fleet-presets/:presetId`
	- `POST /api/fleet-presets/:presetId/load`
- Deliverables:
	- preset management routes with capacity enforcement from base-building variables.
	- transactional load-to-active-fleet behavior.

4. Milestone 3.4: Equipment assignment endpoints
- Add endpoints for listing owned equipment and assigning/removing from roster slots.
- Enforce assignment exclusivity constraints at service layer and DB layer.
- Deliverables:
	- assignment endpoints with conflict-safe behavior.

4.1. Milestone 3.4b: Ship equipment preset endpoints
- Add equipment preset CRUD and load endpoints separate from direct assignment routes.
- Minimum endpoints:
	- `GET /api/ship-equipment-presets`
	- `POST /api/ship-equipment-presets`
	- `PATCH /api/ship-equipment-presets/:presetId`
	- `DELETE /api/ship-equipment-presets/:presetId`
	- `POST /api/ship-equipment-presets/:presetId/load`
- Deliverables:
	- preset management routes with capacity enforcement from base-building variables.
	- transactional load-to-ship-assignment behavior.

5. Milestone 3.5: Expedition endpoints
- Add endpoints to start expedition and claim completion.
- Include idempotency-key handling for claim path.
- Deliverables:
	- expedition start/claim routes with deterministic settlement behavior.

6. Milestone 3.6: OpenAPI contract hardening
- Ensure all Phase 3 endpoints are documented in generated OpenAPI output.
- Ensure request/response schemas map to Zod contracts and shared types.
- Deliverables:
	- complete Phase 3 API docs in `/docs`.

Phase 3 verification checklist:

1. Every new route validates request payloads with Zod.
2. Every new route has OpenAPI schema and appears in `/docs`.
3. Integration tests cover auth and fleet happy path plus one failure path each.
4. No endpoint writes economy/progression state without audit event creation.
5. Placeholder fleet route behavior is fully replaced by persistence-backed logic.

### 3.6) Phase 3 Exit Criteria
Phase 3 is complete only when all conditions below are true:

1. Auth/session endpoints are functional and tested.
2. Fleet/roster/equipment endpoints are persistence-backed and validated.
3. Expedition start/claim endpoints exist with idempotency-aware settlement flow.
4. OpenAPI docs reflect actual runtime request/response contracts.
5. Integration tests pass for the first end-to-end gameplay slice.
6. Fleet preset and ship equipment preset endpoints are implemented and tested with capacity-limit enforcement.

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

