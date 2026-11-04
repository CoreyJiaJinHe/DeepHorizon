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
- Create schema groups: users, sessions, rosters, ships, equipment, fleets, resources, world progress, sorties, quests, expeditions, combat logs.
- Separate immutable game data from mutable player state.
- Enforce server-side timestamps for all timer-sensitive actions.
- Include timer-state schema for repair dock lifecycle and settlement metadata.

4. Phase 3: API surface (REST)
- Auth/session endpoints.
- Fleet/roster/equipment endpoints.
- Sortie runtime endpoints (start, node traversal, manual-navigation choice, withdraw/finalize).
- Quest listing/progress/claim endpoints.
- Expedition and settlement endpoints.
- Repair dock start/claim endpoints.
- Combat settlement endpoints.
- PvP ticket/opponent snapshot endpoints.
- Publish OpenAPI spec and error schema.

5. Phase 4: Worker and timers
- Implement dedicated worker for expedition ticks and daily reset jobs.
- Implement daily/weekly/monthly/yearly quest assignment and reset jobs.
- Implement cadence-boundary expiry for unclaimed recurring quests and deterministic re-assignment for new cadence windows.
- Implement repair completion ticks and offline catch-up evaluation.
- Implement stale/inactive sortie policy with explicit cause separation:
	- server interruption/outage preserves active sortie for resume.
	- client abandon (quit/close) finalizes as withdraw-after-last-battle.
- Implement finalized sortie retention cleanup (default 24h, configurable upper bound 7d).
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

4.1 Milestone 2.4b: Preset systems (separate from active fleets)
- Add separate preset tables for reusable saved compositions.
- Presets are not active deploy fleets and must not reuse active fleet tables.
- Required preset domains:
	- fleet composition presets (save/load into one of ten active fleets)
	- ship equipment presets (save/load equipment set per ship unit type)
- Deliverables:
	- dedicated preset tables and relations.
	- loading logic can project preset data into active fleet/ship assignment tables.

4.2 Milestone 2.4c: Base-building capacity limits for presets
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

5.1 Milestone 2.5b: Progression schema contract (schema-only)
- Keep this milestone schema-only and migration-focused.
- Include persistence fields required for stage-based progression:
	- per-user per-stage progression row
	- clear counter and cleared state
	- unlock/clear timestamps
	- stage template clear requirements (boss-health-bar style)
- Do not implement unlock sequencing behavior in this milestone.
- Deliverables:
	- migration-managed schema for stage progression state.
	- DB checks for non-negative clear counters and valid clear requirements.

5.2 Milestone 2.5c: Base-building upgrade persistence and template seed
- Keep this milestone persistence-focused (schema + migration + baseline seed data).
- Include base-building schema needed for:
	- resource cap upgrades
	- passive resource regen upgrades
	- shipgirl/equipment cap upgrades
- Include template and cost persistence so progression can be data-driven.
- Include baseline seed rows for level 1..N upgrade templates and costs (including premium-cost steps where applicable).
- Do not implement API upgrade application logic in this milestone.
- Deliverables:
	- migration-managed base-building tables and constraints.
	- baseline seeded upgrade templates and costs validated in DB.

5.3 Milestone 2.5d: Quest definition and progress persistence
- Keep this milestone persistence-focused (schema + migration + baseline seed data).
- Add immutable quest-definition tables for objective metadata and rewards (resources, equipment, and optional ships).
- Required quest objective types:
	- kill target count (`Kill X`)
	- map/stage enter (`Go to map and stage Y-Z`)
	- stage clear targets (`Clear Y-Z, A-B, A-C`)
	- stage clear with minimum letter grade (`Clear with grade X+`, grades: `SS`, `S`, `A`, `B`, `C`, `D`, `F`)
- Required quest cadences:
	- daily
	- weekly
	- monthly
	- yearly
	- one-time
- Add chain metadata so chained quests unlock strictly in order.
- Add mutable per-player quest state with progress counters, completion/claim timestamps, and cadence-period key.
- Include idempotency-friendly claim markers so duplicate claim calls cannot duplicate rewards.
- Deliverables:
	- migration-managed quest definition/state tables and constraints.
	- baseline seeded quest definitions for each cadence type and at least one quest chain.

6. Milestone 2.6: Expedition/timer persistence
- Add expedition template and runtime tables to support worker-driven timer completion.
- Include composition, equipment, and stat requirement persistence.
- Include expedition fuel/ammo cost snapshots and multi-resource reward persistence.
- Include equipment-tag reward modifier persistence (for example auxiliary gear bonus).
- Include idempotency-friendly completion/claim marker fields.
- Deliverables:
	- expedition template contract: templates, rewards, requirements, reward modifiers.
	- expedition runtime state model.
	- indexes for active run polling.

6.1 Milestone 2.6b: Repair dock persistence
- Add repair timer tables for damaged roster entries sent to dock.
- Persist formula inputs and snapshots used for duration calculation:
	- HP lost at repair start
	- ship weight value snapshot
	- ship level snapshot
	- computed duration and end timestamp
- Include lifecycle markers for running, completed, and claimed repair states.
- Include idempotency-friendly claim/settlement marker fields.
- Deliverables:
	- repair runtime state model and indexes for active repair polling.
	- constraints ensuring valid timing and non-negative repair inputs.

6.2 Milestone 2.6c: Sortie runtime and navigatable-node persistence
- Add sortie runtime tables to persist active node traversal and deterministic server-side state transitions.
- Add route metadata for node navigation modes:
	- `auto` (server-resolved route)
	- `manual` (player chooses next edge from allowed options)
- Add runtime persistence for:
	- active sortie state per user
	- node visit history and node outcomes
	- pending manual-navigation choices
	- battle resolution snapshots (victory/defeat, EXP/reward deltas)
	- phase transition markers for client animation synchronization
- Add lifecycle markers to differentiate server interruption (resumable) versus client abandon (withdraw-after-last-battle finalization).
- Deliverables:
	- migration-managed sortie runtime and node-route mode schema.
	- indexes for active-sortie polling and pending-manual-choice retrieval.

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
6. Base-building upgrade templates/costs are present and queryable after seed execution.
7. Expedition template tables capture requirements/costs/rewards/modifiers as data, not code constants.
8. Repair dock runtime tables exist with timer lifecycle and settlement markers.
9. Quest tables store objective types, cadence type, chain order, and reward payloads as data.
10. Per-player quest state enforces single-claim semantics and valid cadence-period assignment.
11. Quest schema supports graded clear objectives with minimum-grade parameters and valid grade enum constraints (`SS`, `S`, `A`, `B`, `C`, `D`, `F`).
12. Limit Break persistence enforces 0..5 bounds, max-level progression, and level-reset preconditions in data/service contracts.
13. Luck progression persistence is separate from Limit Break and only advances from duplicate-consumption flows.
14. World routes support both auto-resolved and manual navigatable edges with deterministic server-state transitions.
15. Sortie runtime tables capture traversal, battle outcomes, and phase transition checkpoints for delayed client animation flow.
16. Interruption/abandon semantics are differentiated: server interruption is resumable, client abandon finalizes as withdraw-after-last-battle.

### 3.4) Phase 2 Exit Criteria
Phase 2 is complete only when all conditions below are true:

1. Session, roster, fleet, equipment, resources, progression, and expedition persistence tables exist.
2. Core integrity constraints and indexes are implemented for ownership/assignment/state consistency.
3. Audit event table exists for economy-impacting events.
4. All new schema changes are migration-managed with clean re-run behavior.
5. Shared domain types are updated to match persisted models where applicable.
6. Base-building persistence and baseline upgrade seed data exist for cap/regen systems.
7. Expedition schema contract and repair dock persistence are migration-managed and validated.
8. Quest definition and per-player quest state tables exist with cadence and chain support.
9. Ship growth persistence supports Limit Break (0..5) and duplicate-only Luck progression as separate mechanics.
10. Sortie runtime persistence supports manual node navigation plus differentiated interruption handling (resumable outage vs client-abandon finalization).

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
- `ship_type_slot_rules`
  - Purpose: type-level slot min/max rules.
- `ship_templates`
  - Purpose: stable ship template identity and class metadata.
- `ship_template_equipment_slots`
  - Purpose: slot-indexed equipment restrictions per ship template.

3. Equipment content templates
- `equipment_templates`
  - Purpose: stable equipment identity and baseline behavior. Now also holds the equipment tags because it was stupid to have them separate.
- `equipment_template_stats`
  - Purpose: sparse stat storage by key.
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

### 3.4.3) Ownership FK Hardening Ticket (Deferred)
Ticket goal:

1. Re-introduce DB-level ownership enforcement for cross-domain runtime rows after core schema and migrations are stable.
2. Keep this as an isolated hardening migration so feature delivery is not blocked.

Scope boundary:

1. Include only ownership-chain hardening and related supporting constraints/indexes.
2. Do not bundle unrelated table shape changes in this ticket.
3. Service-layer ownership checks remain mandatory until this ticket is fully deployed.

Target foreign keys to add:

1. `player_expedition_runs (fleet_id, user_id)` -> `fleets (id, user_id)`
2. `player_repair_docks (roster_entry_id, user_id)` -> `roster_entries (id, user_id)`

Required supporting constraints:

1. Add stable composite uniqueness needed by the target references:
	- unique (`fleets.id`, `fleets.user_id`)
	- unique (`roster_entries.id`, `roster_entries.user_id`)
2. Ensure naming remains under PostgreSQL identifier limits to avoid migration drift.

Execution order:

1. Add supporting composite unique indexes.
2. Generate migration and verify SQL ordering in the migration file.
3. Add composite foreign keys.
4. Apply on a clean DB and existing dev DB.

Required validation:

1. `pnpm db:generate` produces a deterministic migration.
2. `pnpm db:migrate` succeeds on clean DB.
3. `pnpm db:migrate` succeeds as a no-op on re-run.
4. Invalid cross-user inserts are rejected at DB level for expedition runs and repair runs.

Acceptance criteria:

1. Composite ownership foreign keys are live for expedition and repair runtime tables.
2. Existing valid seeded data migrates without manual row surgery.
3. Service-layer ownership checks remain in place as defense-in-depth.

### 3.4.4) Quest System Data Model Rules (Locked)
These rules are locked for implementation and must be preserved across migrations and API design.

1. Quest domains and cadence
- Every quest has exactly one cadence type: `daily`, `weekly`, `monthly`, `yearly`, or `one_time`.
- Recurring quests reset by cadence period key; one-time quests never reset after completion/claim.
- Recurring quest rows are unique per `(user, quest, cadence window)` and must never duplicate within the same window.
- Cadence boundary schedule is universal (no per-user timezone):
	- daily reset at `DAILY_RESET_HOUR_UTC`
	- weekly reset on Monday at `DAILY_RESET_HOUR_UTC`
	- monthly reset on day 1 at `DAILY_RESET_HOUR_UTC`
	- yearly reset on January 1 at `DAILY_RESET_HOUR_UTC`

2. Quest objective contract
- Supported objective families:
	- kill count objectives.
	- map/stage enter objectives.
	- stage clear objectives.
	- stage clear minimum-grade objectives (`X+`) using letter grades `SS`, `S`, `A`, `B`, `C`, `D`, `F`.
- Objective parameters (target IDs/counts) are persisted as quest-definition data, not hardcoded in handlers.
- Grade-qualified clear objectives must use a deterministic ranking order for `X+` evaluation:
	- `SS > S > A > B > C > D > F`.

3. Chain quest contract
- Chain quests must include deterministic ordering metadata.
- A chain step unlocks only when the immediate prior step is completed (and claimed if configured).
- Players cannot receive rewards from locked chain steps.

4. Reward and claim contract
- Quest rewards settle using one transactional claim operation across resources, equipment grants, and optional ship grants.
- Claim endpoints must be idempotent and return stable outcomes for duplicate submissions.
- Economy-impacting quest claims must write audit events.
- Completed-but-unclaimed recurring quests must expire at cadence boundary and require a new assignment row in the next cadence window.

5. Ownership and integrity constraints
- Per-player quest progress rows must be uniquely keyed per player, quest definition, and cadence period.
- Progress counters and target counters must be non-negative.
- Completion/claim timestamps must be server-authored.

### 3.4.5) Phase 2.5d Migration Ticket (Immediate Next Step): Quest Definitions, Cadence, Chains, and Player State
Ticket goal:

1. Deliver the full Phase 2.5d quest schema baseline so Phase 3 quest APIs and worker reset flows can be implemented without structural rework.
2. Ensure objective definitions, cadence behavior, chain ordering, and per-player quest progress/claim state are all persistence-driven.

Scope boundary:

1. Include schema, constraints, indexes, and seed-ready definition tables for the quest system.
2. Include per-player quest runtime state for progress, completion, and claim semantics.
3. Include cadence-period binding for recurring quests and permanence semantics for one-time quests.
4. Defer route/service implementation logic to Phase 3 milestones.

Cadence lifecycle behavior requirements (must be implemented by worker + service):

1. Expiry behavior
- If a recurring quest is not claimed by cadence window end, status transitions to `expired` at reset.

2. Re-assignment behavior
- At each new cadence window start, assign a fresh `player_quests` row for eligible recurring quests.
- Historical rows are preserved; no in-place mutation of old-window rows into new windows.

3. Duplicate prevention behavior
- Assignment logic must be idempotent and respect unique keys so repeated worker runs cannot create duplicate rows within one cadence window.

Tables to add in this ticket:

1. Quest definition domain
- `quest_definitions`
	- Purpose: immutable quest identity, cadence, visibility, and chain metadata.
	- Minimum columns:
		- `id`
		- `code` (stable unique quest key)
		- `name`
		- `description`
		- `cadence_type` (`daily`, `weekly`, `monthly`, `yearly`, `one_time`)
		- `is_active`
		- `starts_at` (nullable)
		- `ends_at` (nullable)
		- `chain_id` (nullable)
		- `chain_step` (nullable)
		- `requires_claim_to_unlock_next` (default false)
		- `created_at`
		- `updated_at`
	- Minimum indexes/constraints:
		- unique (`code`)
		- check cadence enum membership
		- check `chain_step >= 1` when `chain_id` is not null
		- unique (`chain_id`, `chain_step`) where `chain_id` is not null

- `quest_objectives`
	- Purpose: one-or-many objective rows per quest definition.
	- Minimum columns:
		- `id`
		- `quest_definition_id`
		- `objective_order`
		- `objective_type` (`kill_count`, `stage_enter`, `stage_clear`, `stage_clear_min_grade`)
		- `target_count` (default 1)
		- `target_map_id` (nullable)
		- `target_stage_id` (nullable)
		- `target_enemy_key` (nullable)
		- `target_min_clear_grade` (nullable enum: `SS`, `S`, `A`, `B`, `C`, `D`, `F`; required when `objective_type=stage_clear_min_grade`)
		- `created_at`
	- Minimum indexes/constraints:
		- unique (`quest_definition_id`, `objective_order`)
		- check `target_count >= 1`
		- objective-type parameter checks:
			- `kill_count` requires `target_enemy_key` and `target_count`
			- `stage_enter` requires `target_map_id` and `target_stage_id`
			- `stage_clear` requires `target_map_id` and `target_stage_id`
			- `stage_clear_min_grade` requires `target_map_id`, `target_stage_id`, and `target_min_clear_grade`

- `quest_grade_ranks`
	- Purpose: immutable grade ranking for deterministic `X+` comparison.
	- Minimum columns:
		- `grade` enum primary key (`SS`, `S`, `A`, `B`, `C`, `D`, `F`)
		- `rank_value` integer unique (`SS` highest)
		- `created_at`
	- Minimum indexes/constraints:
		- unique (`rank_value`)
		- check rank range covers exactly seven grades.

- `quest_rewards`
	- Purpose: payout definitions for each quest across resources, equipment grants, and optional ship grants.
	- Minimum columns:
		- `id`
		- `quest_definition_id`
		- `reward_type` (`resource`, `equipment`, `ship`)
		- `resource_type` (nullable; required when `reward_type=resource`)
		- `equipment_template_id` (nullable; required when `reward_type=equipment`)
		- `ship_template_id` (nullable; required when `reward_type=ship`)
		- `amount` (for stackable resource/equipment rewards; ship grants default to 1)
		- `created_at`
	- Minimum indexes/constraints:
		- reward-type-specific uniqueness and nullability checks.
		- check `amount > 0`
		- if `reward_type=ship`, enforce `amount = 1`.

2. Quest cadence and period domain
- `quest_cadence_windows`
	- Purpose: materialized cadence windows used by worker reset assignment and API visibility.
	- Minimum columns:
		- `id`
		- `cadence_type` (`daily`, `weekly`, `monthly`, `yearly`)
		- `period_key` (for example `2026-05-29`, `2026-W22`, `2026-05`, `2026`)
		- `window_start_at`
		- `window_end_at`
		- `created_at`
	- Minimum indexes/constraints:
		- unique (`cadence_type`, `period_key`)
		- check `window_end_at > window_start_at`

3. Per-player quest runtime state
- `player_quests`
	- Purpose: assignment/progress row for a player and quest within a cadence period (or one-time lifetime).
	- Minimum columns:
		- `id`
		- `user_id`
		- `quest_definition_id`
		- `cadence_window_id` (nullable for `one_time` quests)
		- `status` (`locked`, `available`, `completed`, `claimed`, `expired`)
		- `assigned_at`
		- `completed_at` (nullable)
		- `claimed_at` (nullable)
		- `claim_idempotency_key` (nullable)
		- `created_at`
		- `updated_at`
	- Minimum indexes/constraints:
		- unique (`user_id`, `quest_definition_id`, `cadence_window_id`)
		- check status enum membership
		- unique (`claim_idempotency_key`) where not null
		- one-time quest uniqueness contract via service + filtered unique index strategy:
			- unique (`user_id`, `quest_definition_id`) where `cadence_window_id` is null

- `player_quest_objective_progress`
	- Purpose: per-objective progress counters for each player quest row.
	- Minimum columns:
		- `id`
		- `player_quest_id`
		- `quest_objective_id`
		- `progress_count`
		- `best_clear_grade` (nullable enum: `SS`, `S`, `A`, `B`, `C`, `D`, `F`)
		- `is_complete`
		- `completed_at` (nullable)
		- `updated_at`
	- Minimum indexes/constraints:
		- unique (`player_quest_id`, `quest_objective_id`)
		- check `progress_count >= 0`

Dependency order for implementation:

1. `quest_definitions`
2. `quest_objectives`, `quest_rewards`
3. `quest_grade_ranks`
4. `quest_cadence_windows`
5. `player_quests`
6. `player_quest_objective_progress`

Implementation files to modify:

1. `apps/server/src/db/schema.ts`
2. new module: `apps/server/src/db/schema/quests.ts`
3. new module: `apps/server/src/db/schema/player-quests.ts`
4. optional module split if preferred:
	 - `apps/server/src/db/schema/quest-definitions.ts`
	 - `apps/server/src/db/schema/quest-runtime.ts`
5. generated migration under `apps/server/drizzle/`
6. seed updates:
	 - `apps/server/src/db/seed.ts`

Execution steps:

1. Finalize schema definitions and cross-table references.
2. Get schema signoff.
3. Run:

```bash
pnpm db:generate
pnpm db:migrate
```

4. Validate in Drizzle Studio:
- table list includes all quest definition, cadence, and player runtime groups listed above.
- FK links are present and ownership chain is valid (`users` -> `player_quests` -> objective progress).
- uniqueness and check constraints are present for cadence, chain ordering, objective parameters, and idempotent claim handling.

Ticket acceptance criteria:

1. Migration applies cleanly on current local DB.
2. Re-running `pnpm db:migrate` is a no-op.
3. Quest definitions support objective types: kill count, stage enter, stage clear.
4. Quest definitions support minimum-grade clear objectives with deterministic `X+` evaluation against grade order `SS > S > A > B > C > D > F`.
5. Cadence windows support daily/weekly/monthly/yearly period assignment.
6. Per-player quest rows support one-time quests and recurring quests without duplicate assignment conflicts.
7. Chain metadata uniqueness and ordering constraints are enforced.
8. Quest rewards support resources, equipment, and optional ship grants with valid FK/constraint enforcement.
9. Claim idempotency marker uniqueness prevents duplicate reward settlement paths.
10. Baseline seed includes at least:
	 - one daily quest
	 - one weekly quest
	 - one monthly quest
	 - one yearly quest
	 - one one-time quest
	 - one 3-step chain quest
	 - at least one quest rewarding equipment
	 - at least one quest rewarding a ship
	 - at least one quest requiring stage clear grade `A+`

Out-of-scope for this ticket:

1. Quest API endpoints and response payload design.
2. Worker reset-assignment orchestration implementation.
3. Gameplay-event-to-progress update handlers.

### 3.4.6) Quest Schema Implementation Checklist (Drizzle-first)
This checklist is execution-oriented and maps directly to file changes.

1. Schema entrypoints
- Update `apps/server/src/db/schema.ts` exports for quest modules.

2. Quest definition tables
- Implement immutable quest definition/objective/reward tables in schema modules:
	- `quest_definitions`
	- `quest_objectives`
	- `quest_rewards`
- Enforce cadence/objective enum constraints, chain uniqueness, and reward-type-specific constraints for resource/equipment/ship rewards.
- Enforce cadence/objective enum constraints, chain uniqueness, reward-type-specific constraints for resource/equipment/ship rewards, and grade-threshold constraints for `stage_clear_min_grade` objectives.

3. Quest runtime tables
- Implement recurring window and per-player runtime state tables:
	- `quest_cadence_windows`
	- `player_quests`
	- `player_quest_objective_progress`
- Enforce unique assignment keys, non-negative counters, and idempotent claim keys.

4. Seed integration
- Update `apps/server/src/db/seed.ts` with baseline quest definitions:
	- one daily
	- one weekly
	- one monthly
	- one yearly
	- one one-time
	- one 3-step chain
	- one equipment reward example
	- one ship reward example
	- one minimum-grade clear objective example (for example `A+`)

5. Migration workflow
- Generate/apply migration artifacts in `apps/server/drizzle/`.
- Required commands:

```bash
pnpm db:generate
pnpm db:migrate
```

6. Validation pass
- Re-run `pnpm db:migrate` and verify no-op.
- Validate FK graph and constraints in Drizzle Studio.
- Confirm schema exports and seed execution remain valid.

### 3.4.7) Phase 2.x Migration Ticket (Immediate Next Step): Ship Growth Persistence for Limit Break and Duplicate-Only Luck
Ticket goal:

1. Add persistence required for Limit Break and duplicate-only Luck growth without mixing the two mechanics.
2. Ensure server-authoritative progression can enforce feature contracts deterministically.

Locked feature contracts:

1. Limit Break
- Range: 0..5 times.
- Preconditions per apply action:
	- ship is at its current max level.
	- base max level starts at 100.
	- one duplicate of the same ship template is consumed.
- Effects:
	- level resets.
	- max stats increase by 10 percent per break, up to 50 percent total.
	- max level increases by 10 per break (100 -> 110 -> 120 -> 130 -> 140 -> 150).

2. Luck growth
- Luck can only be raised by consuming duplicates.
- Luck progression is separate from Limit Break progression.
- Luck actions must not mutate Limit Break counters.

2.1 Duplicate-consumption stat growth (locked)
- Duplicate/undesired ship consumption can increase only these four stats:
	- firepower
	- torpedo
	- aa
	- armor
- Duplicate-consumption growth for these stats must clamp at each stat's cap.
- HP is not part of duplicate-consumption growth and only changes through Limit Break rules.

2.2 Level-up growth model (locked)
- Random +1 growth model applies to:
	- firepower
	- torpedo
	- aa
	- armor
- Each eligible level-up may increase one or more of the above stats by +1 according to game logic, never above cap.
- Linear mapping model applies to:
	- evasion
	- asw
	- los
- Linear stats begin at their minimum value and scale with level such that they reach cap at level 100.
- Formula evaluation and RNG are service-layer responsibilities; DB persists inputs, caps, and resulting values.

3. EXP progression persistence
- Player-owned ships must persist both current EXP toward next level and total accumulated EXP.
- Level-up thresholds must come from DB tables, not hardcoded constants.
- EXP progression data must support max-level enforcement tied to Limit Break state.

3.1 Scope boundary for growth behavior
- Schema scope:
	- mutable roster stat persistence (`current_*`, `max_hp`, consumables)
	- immutable cap persistence (`ship_template_stat_caps`)
	- immutable level curve persistence (`ship_level_exp_thresholds`)
- Service scope:
	- duplicate-consumption growth resolution
	- level-up random +1 resolution
	- linear interpolation for evasion/asw/los to level 100 cap
	- cap clamp enforcement and row updates

Tables/columns to add in this ticket:

1. Player-owned ship growth state (`roster_entries` extension)
- Add columns to `roster_entries`:
	- `limit_break_count` integer not null default 0.
	- `max_level` integer not null default 100.
	- `current_exp` bigint not null default 0.
	- `total_exp` bigint not null default 0.
	- `luck_bonus_from_duplicates` integer not null default 0.
	- `ship_player_id` integer
- Minimum checks:
	- `limit_break_count between 0 and 5`.
	- `max_level between 1 and 150`.
	- `current_exp >= 0`.
	- `total_exp >= 0`.
	- `current_exp <= total_exp`.
	- `luck_bonus_from_duplicates >= 0`.
	- strict consistency check: `max_level = 100 + (limit_break_count * 10)`.

2. Ship template stat cap domain (immutable)
- Add table `ship_template_stat_caps`:
	- `ship_template_id` FK -> `ship_templates.id`.
	- `stat_key` enum covering capped stats.
	- `base_cap` integer not null.
	- `created_at` timestamp.
- Minimum constraints:
	- PK/unique (`ship_template_id`, `stat_key`).
	- `base_cap >= 0`.
- Runtime cap contract:
	- `effective_cap = floor(base_cap * (1 + 0.10 * limit_break_count))`.

3. Ship level EXP threshold domain (immutable)
- Add table `ship_level_exp_thresholds`:
	- `level` integer primary key.
	- `required_exp_to_next` bigint not null.
	- `total_exp_to_reach` bigint not null.
	- `created_at` timestamp.
- Minimum constraints:
	- `level between 1 and 150`.
	- `required_exp_to_next >= 0`.
	- `total_exp_to_reach >= 0`.
	- `required_exp_to_next = 0` when `level = 150`.
- Seed contract:
	- levels 1..150 must be seeded.
	- EXP threshold rows are monotonic and deterministic.

4. Duplicate consumption audit separation
- Add `ship_limit_break_events`:
	- captures duplicate consumption and resulting break count transitions.
- Add `ship_luck_growth_events`:
	- captures duplicate consumption and resulting luck bonus transitions.
- Both tables require:
	- `user_id` ownership linkage.
	- `roster_entry_id` linkage.
	- consumed duplicate identity fields.
	- server-authored timestamp.
- These event streams remain separate to enforce mechanic separation and auditability.

Dependency order for implementation:

1. `ship_template_stat_caps`
2. `ship_level_exp_thresholds`
3. `roster_entries` growth/exp columns
4. `ship_limit_break_events`
5. `ship_luck_growth_events`

Implementation files to modify:

1. `apps/server/src/db/schema/ships.ts`
2. `apps/server/src/db/schema/roster.ts`
3. `apps/server/src/db/schema.ts`
4. generated migration under `apps/server/drizzle/`
5. seed updates in `apps/server/src/db/seed.ts` (baseline cap rows + EXP thresholds 1..150)

Execution steps:

1. Finalize schema definitions and constraints.
2. Get schema signoff.
3. Run:

```bash
pnpm db:generate
pnpm db:migrate
```

4. Validate in Drizzle Studio:
- new growth and cap tables exist.
- `roster_entries` includes new growth and EXP fields/checks.
- event table ownership and FK constraints are valid.
- `ship_level_exp_thresholds` is populated for levels 1..150.

Ticket acceptance criteria:

1. Migration applies cleanly on current local DB.
2. Re-running `pnpm db:migrate` is a no-op.
3. `roster_entries` persists Limit Break and Luck state with bounds checks.
4. Stat caps are data-driven via `ship_template_stat_caps`.
5. `roster_entries` persists `current_exp` and `total_exp` with non-negative and consistency checks.
6. EXP thresholds are data-driven via `ship_level_exp_thresholds` for levels 1..150.
7. Limit Break and Luck duplicate-consumption events are stored in separate tables.
8. No existing Phase 1 and Phase 2 behavior regresses.

Out-of-scope for this ticket:

1. API endpoints for applying limit breaks or luck growth.
2. Combat formula balancing for exact stat growth curves beyond cap contract.
3. UI flows for duplicate consumption confirmation.

Follow-up implementation placement:
1. Phase 3 service milestone (new): Ship growth application services
- Implement authoritative growth application endpoints/services that:
	- consume duplicates for firepower/torpedo/aa/armor growth,
	- apply random +1 level-up growth for firepower/torpedo/aa/armor,
	- apply linear level-up mapping for evasion/asw/los,
	- clamp all growth at configured caps from `ship_template_stat_caps`.
- Add integration tests for cap behavior, deterministic clamp rules, and level-100 linear-cap completion.

### 3.4.8) Sortie Runtime and Navigation Rules (Locked)
These rules are locked for implementation and must be preserved across schema, API, and worker behavior.

1. Server-authoritative sortie lifecycle
- Sortie progression is fully server-authoritative.
- Canonical lifecycle states:
	- `started`
	- `navigating`
	- `resolving_node`
	- `awaiting_manual_choice`
	- `battle_result`
	- `withdrawn`
	- `cleared`
	- `failed`
	- `finalized`

2. Navigatable node rules
- Node routes can be `auto` or `manual`.
- For `manual` routes, server returns the allowed outbound edges and waits for a validated player choice.
- Invalid edge choices are rejected with no runtime mutation.

2.1 Pre-combat formation selection (locked)
- Before combat resolution, user selects formation from the allowed set.
- Locked formation options and intended role tags:
	- `line_ahead`: surface fleet combat focus
	- `eschelon`: mixed profile
	- `diamond`: anti-air profile
	- `line_abreast`: anti-submarine profile
	- `double_line`: reduced aggro weight for backline ships (first three ships in fleet order)
- Formation choice is recorded in sortie runtime and combat snapshot payloads.
- If formation is not provided in a phase that requires it, combat resolution is rejected with a validation error.

3. Client animation and phase synchronization
- Server returns deterministic phase payloads and transition tokens/checkpoints.
- Frontend animation delays do not advance server state by themselves.
- State advances only by explicit API calls with valid sortie phase context.

4. Interruption and abandonment handling
- If the server process is interrupted or unavailable, active sortie runtime is preserved and resumable when service returns.
- If the player abandons the sortie by quitting/closing, unresolved runtime is finalized as withdraw-after-latest-completed-battle.
- On next client boot, frontend must call an active-sortie check endpoint before entering gameplay flow and prompt user to either:
	- resume existing sortie, or
	- abandon it (triggering withdraw settlement with rewards, damage, and EXP processing).
- Finalization and resume actions are idempotent and safe to retry.

5. Settlement and audit
- Battle/withdraw/clear settlements write deterministic reward/EXP/resource deltas.
- Economy-impacting sortie settlements write audit events.

6. Active-runtime and retention policy
- At most one active sortie runtime row is allowed per player.
- Finalized sortie runtime rows are operational checkpoints, not permanent archives.
- Retention target:
	- default: keep finalized sortie rows for 24 hours.
	- configurable upper bound: 7 days.
- Worker cleanup deletes finalized rows older than configured retention.

7. User-visible history policy
- Sortie runtime history is not a full user-facing archive.
- If exposed at all, return only a capped recent window (default: last 5 finalized sorties).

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

3.1 Milestone 3.3b: Fleet preset endpoints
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

3.2 Milestone 3.3c: Progression unlock and clear semantics
- Implement stage progression behavior in API/service layer using persisted schema from Phase 2.
- Required behavior:
	- Stage 1 unlocks when a world/map becomes available.
	- Stage N+1 unlocks only after Stage N is fully cleared.
	- Fully cleared means `clear_count >= clears_required` for that stage.
	- Special stages do not block next-world unlock unless explicitly configured to do so.
- Deliverables:
	- progression service implementation and route integration.
	- tests for sequential unlocks, repeated-clear stages, and special-stage handling.

4. Milestone 3.4: Equipment assignment endpoints
- Add endpoints for listing owned equipment and assigning/removing from roster slots.
- Enforce assignment exclusivity constraints at service layer and DB layer.
- Deliverables:
	- assignment endpoints with conflict-safe behavior.

4.1 Milestone 3.4b: Ship equipment preset endpoints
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

5.1 Milestone 3.5b: Repair dock endpoints and duration contract
- Add repair endpoints to send damaged ships to dock and claim completed repairs.
- Minimum endpoints:
	- `POST /api/repair-docks/start`
	- `POST /api/repair-docks/:repairRunId/claim`
	- `GET /api/repair-docks/active`
- Required behavior:
	- Start requests only allowed for damaged roster entries.
	- Repair duration is computed from HP lost, ship weight, and ship level.
	- Completion/claim behavior is idempotent and transaction-safe.
	- Claim sets HP to full and writes audit events for economy-impacting acceleration/consumables if used.
- Deliverables:
	- persistence-backed repair start/claim routes with deterministic settlement behavior.
	- integration tests for duration computation and duplicate claim protection.

5.2 Milestone 3.5c: Repair duration formula contract (locked)
- Lock one deterministic formula so API and worker compute the same duration.
- Canonical formula:
	- `hp_lost = max_hp - current_hp`
	- `level_factor = clamp(0.50, 1.25, 1.10 - (ship_level * 0.005))`
	- `raw_minutes = hp_lost * ship_weight * level_factor`
	- `repair_duration_minutes = ceil(clamp(1, 4320, raw_minutes))`
- Contract rules:
	- `ship_weight` is read from immutable ship template data and snapshotted at repair start.
	- `ship_level` is snapshotted at repair start.
	- Duration snapshots are immutable for the running repair (no mid-run recalculation).
	- Any formula constants are versioned and stored in config so future tuning is migration-safe.
- Deliverables:
	- shared formula utility used by repair start endpoint and worker settlement path.
	- integration tests validating boundary cases (minimum clamp, maximum clamp, level scaling).

6. Milestone 3.6: OpenAPI contract hardening
- Ensure all Phase 3 endpoints are documented in generated OpenAPI output.
- Ensure request/response schemas map to Zod contracts and shared types.
- Deliverables:
	- complete Phase 3 API docs in `/docs`.

7. Milestone 3.7: Progression endpoints
- Add progression endpoints required for world/stage UI flows.
- Minimum endpoints:
	- `GET /api/progression/worlds/:worldId/stages`
	- `POST /api/progression/stages/:stageId/record-clear`
- Deliverables:
	- persistence-backed progression routes with Zod validation and OpenAPI docs.
	- `record-clear` accepts and validates `clear_grade` in (`SS`, `S`, `A`, `B`, `C`, `D`, `F`).
	- integration tests for clear recording, unlock transitions, and grade capture.

8. Milestone 3.8: Base-building upgrade endpoints and settlement logic
- Add persistence-backed endpoints for base-building upgrades.
- Minimum endpoints:
	- `GET /api/base/upgrades`
	- `POST /api/base/upgrades/apply`
- Required behavior:
	- Resolve next upgrade template by player state and upgrade category/target.
	- Validate cost affordability against `player_resources`.
	- Deduct costs and apply upgrade effects atomically (single transaction).
	- Enforce idempotency for settlement-style apply requests.
	- Write audit event rows for economy-impacting upgrade actions.
- Deliverables:
	- server-authoritative base-building upgrade service and route integration.
	- integration tests for success, insufficient resources, and duplicate/idempotent request paths.

9. Milestone 3.9: Quest endpoints and chain unlock semantics
- Add persistence-backed quest endpoints for listing and claiming quests.
- Minimum endpoints:
	- `GET /api/quests`
	- `GET /api/quests?cadence=daily|weekly|monthly|yearly|one_time`
	- `POST /api/quests/:questId/claim`
- Required behavior:
	- Quest progress is updated only from server-authoritative gameplay events (kill, stage enter, stage clear with grade capture); no direct client-set progress endpoint.
	- Claim validates completion state, cadence window, and chain unlock preconditions.
	- Daily/weekly/monthly/yearly recurring quest visibility is bound to the active cadence window and excludes expired windows.
	- At cadence boundary, completed-but-unclaimed recurring quests are expired and not claimable in the new window.
	- Claim writes rewards atomically and idempotently for resources, equipment grants, and optional ship grants.
	- Grade-qualified clear objectives (`X+`) evaluate using canonical grade order `SS > S > A > B > C > D > F`.
	- Chain quests unlock strictly in order after predecessor completion.
- Deliverables:
	- quest listing/claim routes with Zod validation and OpenAPI docs.
	- integration tests for recurring reset visibility, boundary expiry (completed-but-unclaimed), idempotent re-assignment without duplicates, one-time completion behavior, chain unlock order, duplicate claim protection, mixed reward types (resource/equipment/ship), and grade-threshold objectives.

10. Milestone 3.10: Sortie runtime endpoints and phase-sync contract
- Add persistence-backed sortie endpoints for map-stage execution.
- Minimum endpoints:
	- `POST /api/sorties/start`
	- `GET /api/sorties/active`
	- `GET /api/sorties/:sortieId`
	- `POST /api/sorties/:sortieId/advance`
	- `POST /api/sorties/:sortieId/choose-edge`
	- `POST /api/sorties/:sortieId/withdraw`
	- `POST /api/sorties/:sortieId/finalize`
- Required behavior:
	- On client app boot, frontend calls `GET /api/sorties/active` before loading gameplay and blocks entry until resume/abandon decision is resolved.
	- `GET /api/sorties/active` returns either no-active-sortie or the active sortie snapshot required to resume safely.
	- Server interruption/outage must not auto-finalize active sorties; preserved runtime is resumable.
	- Client abandon (quit/close) finalizes runtime as withdraw-after-last-battle according to locked rule 3.4.8.
	- `choose-edge` is only valid when current node is manual-navigation mode.
	- `advance` must enforce pre-combat formation selection when current phase requires formation.
	- `advance` requires valid phase transition token/context and must be idempotent for repeated client submissions.
	- Sortie node outcomes include combat/resource/manual-navigation event payloads for UI playback.
- Deliverables:
	- sortie runtime routes with Zod validation and OpenAPI docs.
	- integration tests for active-sortie bootstrap check, resume flow, abandon-finalization flow, manual edge selection, invalid choice rejection, phase token mismatch, formation-required combat phase validation, and duplicate advance submission.

### 3.5.1) REST API Surface Contract (Endpoint Lock)
This section locks the planned REST API surface for Phase 3 implementation.

Authentication model (alpha lock):

1. Session model
- Cookie-based server sessions only for alpha (no bearer tokens for client auth).
- Session cookie is `HttpOnly`, `Secure` in production, `SameSite=Lax`, and path-scoped to `/`.
- Session records are persisted in `user_sessions` with revocation and expiry timestamps.

2. Credential model
- Username/password login.
- Passwords are stored as strong password hashes (Argon2id or bcrypt with project-approved parameters).
- No plaintext or reversible credential storage.

3. Session lifecycle
- Registration creates account and optionally starts first session.
- Login creates a new server session and sets cookie.
- Logout revokes current session and clears cookie.
- Session-list and revoke endpoints are supported for account safety.

4. Request validation and errors
- Every endpoint validates request/params/query/body using Zod.
- Standard error envelope is applied uniformly.
- State-changing endpoints use idempotency keys where settlement behavior exists.

Endpoint catalog by interface:

1. System and docs
- `GET /health`
- `GET /docs`
- `GET /docs/json`

2. Authentication and account
- `POST /api/auth/register`
	- Create account (username/password) with policy validation.
- `POST /api/auth/login`
	- Authenticate and issue session cookie.
- `POST /api/auth/logout`
	- Revoke current session and clear cookie.
- `POST /api/auth/logout-all`
	- Revoke all sessions for authenticated account.
- `GET /api/auth/me`
	- Return current authenticated account/session summary.
- `GET /api/auth/sessions`
	- List active sessions for current account.
- `DELETE /api/auth/sessions/:sessionId`
	- Revoke specific session (except current session rules defined by policy).

3. Bootstrap/profile interface
- `GET /api/bootstrap`
	- Return initial shell payload for client startup (account summary, resources snapshot, active fleet IDs, quest counters).
- `GET /api/profile`
	- Return player profile/base progression summary.

4. Roster and ships
- `GET /api/roster`
- `GET /api/roster/:rosterEntryId`
- `PATCH /api/roster/:rosterEntryId/lock`
- `PATCH /api/roster/:rosterEntryId/nickname`
- `POST /api/roster/:rosterEntryId/limit-break`
- `POST /api/roster/:rosterEntryId/luck-feed`

5. Fleets (active)
- `GET /api/fleets`
- `POST /api/fleets`
- `PATCH /api/fleets/:fleetId`
- `PUT /api/fleets/:fleetId/members`
- `DELETE /api/fleets/:fleetId/members/:slotIndex`

6. Fleet presets
- `GET /api/fleet-presets`
- `POST /api/fleet-presets`
- `PATCH /api/fleet-presets/:presetId`
- `DELETE /api/fleet-presets/:presetId`
- `POST /api/fleet-presets/:presetId/load`

7. Equipment inventory and assignment
- `GET /api/equipment`
- `GET /api/equipment/:playerEquipmentId`
- `PATCH /api/equipment/:playerEquipmentId/lock`
- `PUT /api/roster/:rosterEntryId/equipment`
- `DELETE /api/roster/:rosterEntryId/equipment/:slotIndex`

8. Ship equipment presets
- `GET /api/ship-equipment-presets`
- `POST /api/ship-equipment-presets`
- `PATCH /api/ship-equipment-presets/:presetId`
- `DELETE /api/ship-equipment-presets/:presetId`
- `POST /api/ship-equipment-presets/:presetId/load`

9. Resources and economy views
- `GET /api/resources`
- `GET /api/resources/history`

10. Worlds, stages, and progression
- `GET /api/worlds`
- `GET /api/worlds/:worldId/stages`
- `GET /api/progression/worlds/:worldId/stages`
- `POST /api/progression/stages/:stageId/record-clear`
	- Includes `clear_grade` (`SS`, `S`, `A`, `B`, `C`, `D`, `F`).

10.1 Sortie runtime
- `POST /api/sorties/start`
- `GET /api/sorties/:sortieId`
- `POST /api/sorties/:sortieId/advance`
- `POST /api/sorties/:sortieId/choose-edge`
- `POST /api/sorties/:sortieId/withdraw`
- `POST /api/sorties/:sortieId/finalize`

11. Expeditions
- `GET /api/expeditions/templates`
- `GET /api/expeditions/active`
- `POST /api/expeditions/start`
- `POST /api/expeditions/:runId/claim`

12. Repair docks
- `GET /api/repair-docks/active`
- `POST /api/repair-docks/start`
- `POST /api/repair-docks/:repairRunId/claim`

13. Base-building upgrades
- `GET /api/base/upgrades`
- `POST /api/base/upgrades/apply`

14. Quests
- `GET /api/quests`
- `GET /api/quests?cadence=daily|weekly|monthly|yearly|one_time`
- `GET /api/quests/:questId`
- `POST /api/quests/:questId/claim`

15. PvP snapshot interface
- `GET /api/pvp/tickets`
- `POST /api/pvp/tickets/refresh`
- `GET /api/pvp/opponents/:opponentId/snapshot`

16. Audit and operator interface (admin/internal)
- `GET /api/audit/events`
- `GET /api/audit/events/:eventId`

Endpoint policy notes:

1. Authorization
- All `/api/*` endpoints require authenticated session except:
	- `POST /api/auth/register`
	- `POST /api/auth/login`
	- `GET /health`
	- docs endpoints

2. Idempotency-required endpoints
- `POST /api/expeditions/:runId/claim`
- `POST /api/repair-docks/:repairRunId/claim`
- `POST /api/base/upgrades/apply`
- `POST /api/quests/:questId/claim`
- `POST /api/roster/:rosterEntryId/limit-break`
- `POST /api/roster/:rosterEntryId/luck-feed`

3. Interface ownership rules
- Every mutable endpoint enforces user ownership at service layer and DB layer where constraints exist.
- Preset load operations are transactional and fail atomically.

4. OpenAPI grouping tags (minimum)
- `system`
- `auth`
- `profile`
- `roster`
- `fleets`
- `fleet-presets`
- `equipment`
- `ship-equipment-presets`
- `resources`
- `worlds`
- `sorties`
- `progression`
- `expeditions`
- `repair-docks`
- `base-upgrades`
- `quests`
- `pvp`
- `audit`

### 3.5.2) OpenAPI-first Endpoint Contract Matrix (Execution Checklist)
This section defines implementation-ready endpoint contracts. Each endpoint must have a Zod request schema, Zod response schema, OpenAPI docs, auth policy, and idempotency policy.

Contract legend:

1. Auth policy
- `public`: no session required.
- `session`: authenticated cookie session required.

2. Idempotency policy
- `required`: `Idempotency-Key` header required.
- `recommended`: accepted and used when provided.
- `none`: not used.

3. Envelope policy
- Success envelope: `{ success: true, data, meta? }`
- Error envelope: `{ success: false, error: { code, message, details? } }`

System and docs contracts:

1. `GET /health`
- Auth: `public`
- Idempotency: `none`
- Response: service status, version, timestamp.

2. `GET /docs`
- Auth: `public`
- Idempotency: `none`
- Response: Swagger UI HTML.

3. `GET /docs/json`
- Auth: `public`
- Idempotency: `none`
- Response: OpenAPI JSON document.

Auth and account contracts:

1. `POST /api/auth/register`
- Auth: `public`
- Idempotency: `recommended`
- Request body: username, password.
- Success: account summary; optional session bootstrap metadata.

2. `POST /api/auth/login`
- Auth: `public`
- Idempotency: `none`
- Request body: username, password.
- Success: account/session summary + session cookie set.

3. `POST /api/auth/logout`
- Auth: `session`
- Idempotency: `none`
- Request body: none.
- Success: session revoked + cookie cleared.

4. `POST /api/auth/logout-all`
- Auth: `session`
- Idempotency: `none`
- Request body: optional current-session keep flag.
- Success: revoked session count.

5. `GET /api/auth/me`
- Auth: `session`
- Idempotency: `none`
- Response: account profile, current session metadata, server time.

6. `GET /api/auth/sessions`
- Auth: `session`
- Idempotency: `none`
- Response: paged active session list.

7. `DELETE /api/auth/sessions/:sessionId`
- Auth: `session`
- Idempotency: `none`
- Params: sessionId.
- Success: revoked session summary.

Bootstrap/profile contracts:

1. `GET /api/bootstrap`
- Auth: `session`
- Idempotency: `none`
- Response: initial shell payload (profile, resources summary, fleet IDs, quest counters).

2. `GET /api/profile`
- Auth: `session`
- Idempotency: `none`
- Response: player base profile and progression snapshot.

Roster and ship-growth contracts:

1. `GET /api/roster`
- Auth: `session`
- Idempotency: `none`
- Query: pagination/filter/sort.
- Response: paged roster entries.

2. `GET /api/roster/:rosterEntryId`
- Auth: `session`
- Idempotency: `none`
- Params: rosterEntryId.
- Response: roster entry detail, growth state, assignment summary.

3. `PATCH /api/roster/:rosterEntryId/lock`
- Auth: `session`
- Idempotency: `none`
- Request body: isLocked.
- Success: updated lock state.

4. `PATCH /api/roster/:rosterEntryId/nickname`
- Auth: `session`
- Idempotency: `none`
- Request body: nickname.
- Success: updated roster entry summary.

5. `POST /api/roster/:rosterEntryId/limit-break`
- Auth: `session`
- Idempotency: `required`
- Request body: consumed duplicate reference.
- Success: updated growth state, resource deltas, audit reference.

6. `POST /api/roster/:rosterEntryId/luck-feed`
- Auth: `session`
- Idempotency: `required`
- Request body: consumed duplicate reference.
- Success: updated luck progression state, audit reference.

Fleet contracts:

1. `GET /api/fleets`
- Auth: `session`
- Idempotency: `none`
- Response: fleet list with members.

2. `POST /api/fleets`
- Auth: `session`
- Idempotency: `none`
- Request body: fleet name, sortOrder optional.
- Success: created fleet.

3. `PATCH /api/fleets/:fleetId`
- Auth: `session`
- Idempotency: `none`
- Request body: mutable fleet fields.
- Success: updated fleet.

4. `PUT /api/fleets/:fleetId/members`
- Auth: `session`
- Idempotency: `none`
- Request body: ordered member slots.
- Success: updated member ordering snapshot.

5. `DELETE /api/fleets/:fleetId/members/:slotIndex`
- Auth: `session`
- Idempotency: `none`
- Params: fleetId, slotIndex.
- Success: updated fleet summary.

Fleet preset contracts:

1. `GET /api/fleet-presets`
- Auth: `session`
- Idempotency: `none`
- Response: preset list and capacity summary.

2. `POST /api/fleet-presets`
- Auth: `session`
- Idempotency: `none`
- Request body: name, members.
- Success: created preset.

3. `PATCH /api/fleet-presets/:presetId`
- Auth: `session`
- Idempotency: `none`
- Request body: name and/or members.
- Success: updated preset.

4. `DELETE /api/fleet-presets/:presetId`
- Auth: `session`
- Idempotency: `none`
- Params: presetId.
- Success: delete summary.

5. `POST /api/fleet-presets/:presetId/load`
- Auth: `session`
- Idempotency: `recommended`
- Request body: targetFleetId.
- Success: target fleet post-load snapshot.

Equipment contracts:

1. `GET /api/equipment`
- Auth: `session`
- Idempotency: `none`
- Query: pagination/filter.
- Response: player equipment list.

2. `GET /api/equipment/:playerEquipmentId`
- Auth: `session`
- Idempotency: `none`
- Response: equipment detail.

3. `PATCH /api/equipment/:playerEquipmentId/lock`
- Auth: `session`
- Idempotency: `none`
- Request body: isLocked.
- Success: updated lock state.

4. `PUT /api/roster/:rosterEntryId/equipment`
- Auth: `session`
- Idempotency: `none`
- Request body: slot-indexed assignment set.
- Success: updated assignment snapshot.

5. `DELETE /api/roster/:rosterEntryId/equipment/:slotIndex`
- Auth: `session`
- Idempotency: `none`
- Success: updated assignment snapshot.

Ship equipment preset contracts:

1. `GET /api/ship-equipment-presets`
- Auth: `session`
- Idempotency: `none`
- Response: preset list and capacity summary.

2. `POST /api/ship-equipment-presets`
- Auth: `session`
- Idempotency: `none`
- Request body: name, compatible ship scope, slot loadout.
- Success: created preset.

3. `PATCH /api/ship-equipment-presets/:presetId`
- Auth: `session`
- Idempotency: `none`
- Request body: mutable fields.
- Success: updated preset.

4. `DELETE /api/ship-equipment-presets/:presetId`
- Auth: `session`
- Idempotency: `none`
- Success: delete summary.

5. `POST /api/ship-equipment-presets/:presetId/load`
- Auth: `session`
- Idempotency: `recommended`
- Request body: targetRosterEntryId.
- Success: target ship equipment snapshot.

Resource and economy view contracts:

1. `GET /api/resources`
- Auth: `session`
- Idempotency: `none`
- Response: current resource balances and caps.

2. `GET /api/resources/history`
- Auth: `session`
- Idempotency: `none`
- Query: cursor/time range.
- Response: resource delta history (read model).

World/progression contracts:

1. `GET /api/worlds`
- Auth: `session`
- Idempotency: `none`
- Response: world/stage summary cards.

2. `GET /api/worlds/:worldId/stages`
- Auth: `session`
- Idempotency: `none`
- Response: stage metadata list for world.

3. `GET /api/progression/worlds/:worldId/stages`
- Auth: `session`
- Idempotency: `none`
- Response: per-stage unlock and clear progression state.

4. `POST /api/progression/stages/:stageId/record-clear`
- Auth: `session`
- Idempotency: `required`
- Request body: clear outcome payload including `clear_grade` in `SS|S|A|B|C|D|F`.
- Success: updated progression snapshot and objective update hints.

Sortie runtime contracts:

1. `POST /api/sorties/start`
- Auth: `session`
- Idempotency: `recommended`
- Request body: worldId, stageId, fleetId, optional client context.
- Success: created sortie runtime snapshot with initial phase token.

2. `GET /api/sorties/:sortieId`
- Auth: `session`
- Idempotency: `none`
- Response: authoritative current sortie state, node position, pending choices, phase token.

3. `POST /api/sorties/:sortieId/advance`
- Auth: `session`
- Idempotency: `required`
- Request body: phase token/context and optional `formationChoice` (`line_ahead|eschelon|diamond|line_abreast|double_line`) when current phase requires pre-combat formation selection.
- Success: next deterministic phase payload (node event/combat/result/next choice) including accepted formation when applied.

4. `POST /api/sorties/:sortieId/choose-edge`
- Auth: `session`
- Idempotency: `required`
- Request body: chosenEdgeId + phase token/context.
- Success: accepted route transition snapshot.

5. `POST /api/sorties/:sortieId/withdraw`
- Auth: `session`
- Idempotency: `required`
- Request body: phase token/context.
- Success: withdrawn settlement snapshot.

6. `POST /api/sorties/:sortieId/finalize`
- Auth: `session`
- Idempotency: `required`
- Request body: optional finalization reason (`disconnect`, `timeout`, `explicit`).
- Success: finalized sortie summary and settlement result.

Expedition contracts:

1. `GET /api/expeditions/templates`
- Auth: `session`
- Idempotency: `none`
- Response: available expedition templates.

2. `GET /api/expeditions/active`
- Auth: `session`
- Idempotency: `none`
- Response: active run list with timers.

3. `POST /api/expeditions/start`
- Auth: `session`
- Idempotency: `none`
- Request body: fleetId, expeditionTemplateId.
- Success: started run snapshot.

4. `POST /api/expeditions/:runId/claim`
- Auth: `session`
- Idempotency: `required`
- Request body: settlement confirmation payload.
- Success: rewards settlement snapshot.

Repair dock contracts:

1. `GET /api/repair-docks/active`
- Auth: `session`
- Idempotency: `none`
- Response: active repair runs.

2. `POST /api/repair-docks/start`
- Auth: `session`
- Idempotency: `none`
- Request body: rosterEntryId, optional acceleration flags.
- Success: started repair snapshot.

3. `POST /api/repair-docks/:repairRunId/claim`
- Auth: `session`
- Idempotency: `required`
- Request body: settlement confirmation payload.
- Success: claim settlement snapshot.

Base-upgrade contracts:

1. `GET /api/base/upgrades`
- Auth: `session`
- Idempotency: `none`
- Response: upgrade availability and next costs.

2. `POST /api/base/upgrades/apply`
- Auth: `session`
- Idempotency: `required`
- Request body: category/target and expected version hints.
- Success: upgraded state snapshot + resource deltas.

Quest contracts:

1. `GET /api/quests`
- Auth: `session`
- Idempotency: `none`
- Query: optional status filters.
- Response: grouped quest list.

2. `GET /api/quests?cadence=daily|weekly|monthly|yearly|one_time`
- Auth: `session`
- Idempotency: `none`
- Response: cadence-filtered quest list.

3. `GET /api/quests/:questId`
- Auth: `session`
- Idempotency: `none`
- Response: quest detail with objective progress and reward payload.

4. `POST /api/quests/:questId/claim`
- Auth: `session`
- Idempotency: `required`
- Request body: optional client claim context.
- Success: claim settlement snapshot (resources/equipment/ship grants).

PvP contracts:

1. `GET /api/pvp/tickets`
- Auth: `session`
- Idempotency: `none`
- Response: ticket balances and reset metadata.

2. `POST /api/pvp/tickets/refresh`
- Auth: `session`
- Idempotency: `required`
- Request body: none.
- Success: refreshed ticket summary.

3. `GET /api/pvp/opponents/:opponentId/snapshot`
- Auth: `session`
- Idempotency: `none`
- Response: opponent snapshot payload.

Audit/operator contracts:

1. `GET /api/audit/events`
- Auth: `session` (admin/internal policy)
- Idempotency: `none`
- Query: date range, actor, action, pagination.
- Response: audit event page.

2. `GET /api/audit/events/:eventId`
- Auth: `session` (admin/internal policy)
- Idempotency: `none`
- Response: audit event detail.

OpenAPI completion criteria for this matrix:

1. Every endpoint above has:
- operationId
- tags
- request schema reference
- success response schema reference
- error response schema references

2. Security and idempotency are explicitly documented per endpoint in OpenAPI descriptions.

3. All path/query params are represented as typed schema components.

### 3.5.3) Endpoint Rollout Priority Matrix (P0/P1/P2)
This matrix locks endpoint implementation order for Phase 3 execution.

P0 (must-have for first playable vertical slice):

1. System/auth bootstrap
- `GET /health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/bootstrap`

2. Core state and composition
- `GET /api/roster`
- `GET /api/fleets`
- `POST /api/fleets`
- `PATCH /api/fleets/:fleetId`
- `PUT /api/fleets/:fleetId/members`
- `GET /api/equipment`
- `PUT /api/roster/:rosterEntryId/equipment`

3. Sortie/progression loop
- `GET /api/worlds`
- `GET /api/worlds/:worldId/stages`
- `POST /api/sorties/start`
- `GET /api/sorties/:sortieId`
- `POST /api/sorties/:sortieId/advance`
- `POST /api/sorties/:sortieId/choose-edge`
- `POST /api/sorties/:sortieId/withdraw`
- `POST /api/sorties/:sortieId/finalize`
- `POST /api/progression/stages/:stageId/record-clear`

4. Core reward settlement visibility
- `GET /api/resources`

P1 (required for alpha completeness):

1. Session/account safety
- `POST /api/auth/logout-all`
- `GET /api/auth/sessions`
- `DELETE /api/auth/sessions/:sessionId`
- `GET /api/profile`

2. Preset systems
- `GET /api/fleet-presets`
- `POST /api/fleet-presets`
- `PATCH /api/fleet-presets/:presetId`
- `DELETE /api/fleet-presets/:presetId`
- `POST /api/fleet-presets/:presetId/load`
- `GET /api/ship-equipment-presets`
- `POST /api/ship-equipment-presets`
- `PATCH /api/ship-equipment-presets/:presetId`
- `DELETE /api/ship-equipment-presets/:presetId`
- `POST /api/ship-equipment-presets/:presetId/load`

3. Quests and growth
- `GET /api/quests`
- `GET /api/quests?cadence=daily|weekly|monthly|yearly|one_time`
- `GET /api/quests/:questId`
- `POST /api/quests/:questId/claim`
- `POST /api/roster/:rosterEntryId/limit-break`
- `POST /api/roster/:rosterEntryId/luck-feed`

4. Timer loops
- `GET /api/expeditions/templates`
- `GET /api/expeditions/active`
- `POST /api/expeditions/start`
- `POST /api/expeditions/:runId/claim`
- `GET /api/repair-docks/active`
- `POST /api/repair-docks/start`
- `POST /api/repair-docks/:repairRunId/claim`
- `GET /api/base/upgrades`
- `POST /api/base/upgrades/apply`

P2 (post-alpha hardening/ops/read models):

1. Economy/history/operator views
- `GET /api/resources/history`
- `GET /api/audit/events`
- `GET /api/audit/events/:eventId`

2. PvP interfaces
- `GET /api/pvp/tickets`
- `POST /api/pvp/tickets/refresh`
- `GET /api/pvp/opponents/:opponentId/snapshot`

3. Non-critical per-entity detail routes
- `GET /api/roster/:rosterEntryId`
- `PATCH /api/roster/:rosterEntryId/lock`
- `PATCH /api/roster/:rosterEntryId/nickname`
- `GET /api/equipment/:playerEquipmentId`
- `PATCH /api/equipment/:playerEquipmentId/lock`

Priority execution guardrails:

1. P0 completion gate
- P0 endpoints must be fully documented in OpenAPI with passing integration tests before P1 coding begins.

2. P1 completion gate
- P1 endpoints must pass idempotency and ownership tests before P2 rollout.

3. P2 deployment gate
- P2 endpoints can ship incrementally behind internal/feature flags without blocking core gameplay loop.

Phase 3 verification checklist:

1. Every new route validates request payloads with Zod.
2. Every new route has OpenAPI schema and appears in `/docs`.
3. Integration tests cover auth and fleet happy path plus one failure path each.
4. No endpoint writes economy/progression state without audit event creation.
5. Placeholder fleet route behavior is fully replaced by persistence-backed logic.
6. Base-building upgrade routes settle costs/effects atomically and pass idempotency tests.
7. Repair dock routes enforce start rules, deterministic duration, and idempotent claim behavior.
8. Quest routes enforce cadence filtering, chain ordering, and idempotent reward claims.
9. Quest claim routes correctly settle resource/equipment/ship rewards in one transaction.
10. Grade-qualified quest objectives (`X+`) evaluate correctly against recorded clear grades.
11. Sortie endpoints enforce phase-token synchronization and deterministic server-state transitions.
12. Manual-navigation nodes only accept valid outbound edge choices.
13. Server interruption preserves resumable active sorties; client-abandon path finalizes as withdraw-after-last-battle behavior.
14. Combat phases that require formation reject `advance` without a valid formation choice.

### 3.6) Phase 3 Exit Criteria
Phase 3 is complete only when all conditions below are true:

1. Auth/session endpoints are functional and tested.
2. Fleet/roster/equipment endpoints are persistence-backed and validated.
3. Expedition start/claim endpoints exist with idempotency-aware settlement flow.
4. OpenAPI docs reflect actual runtime request/response contracts.
5. Integration tests pass for the first end-to-end gameplay slice.
6. Fleet preset and ship equipment preset endpoints are implemented and tested with capacity-limit enforcement.
7. Base-building upgrade endpoints are implemented and tested for cap/regen progression.
8. Repair dock endpoints are implemented and tested for timed HP restoration flow.
9. Quest endpoints are implemented and tested for daily/weekly/monthly/yearly/one-time behavior and chain unlock progression.
10. Quest endpoint tests cover resource rewards, equipment rewards, and optional ship rewards.
11. Quest endpoint tests cover graded clear objective evaluation for thresholds like `A+` and `S+`.
12. Sortie endpoint tests pass for manual-navigation paths, delayed phase transitions, and disconnect finalization.
13. Sortie endpoint tests pass for pre-combat formation selection validation and accepted formation propagation.

### 4) Readiness Checklist (Mismatch Prevention)
All boxes must be complete before implementation starts in each phase:

1. API contract readiness
- Endpoint naming/version strategy documented.
- Error schema documented.
- Pagination/filter conventions documented.
- Quest objective and cadence filter conventions documented.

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
- Weekly/monthly/yearly quest reset boundaries documented.
- DST handling documented.

5. Deployment readiness
- VPS baseline (OS, runtime versions) documented.
- Rollback steps documented and tested.
- Backup/restore cadence documented and tested.

### 5) Verification Strategy
1. Deterministic combat tests for phase transitions and reward outputs.
2. Expedition timing tests for active, offline, delayed-claim scenarios.
3. Repair dock timing tests for active, offline, delayed-claim, and duplicate-claim scenarios.
4. Migration rollback tests on staging.
5. Restart/recovery tests for API and worker to validate no duplicate settlement.
6. End-to-end flow tests from fleet edits to rewards persistence.
7. Quest progression tests for kill/map-stage-enter/stage-clear objectives across all cadences.
8. Quest chain tests for strict unlock order and duplicate-claim idempotency.
9. Quest reward tests for mixed reward bundles (resource + equipment + optional ship) with atomic settlement guarantees.
10. Quest grade-threshold tests for `X+` completion semantics using grade set `SS`, `S`, `A`, `B`, `C`, `D`, `F`.
11. Sortie runtime tests for active-sortie bootstrap check, resume flow after server interruption, and abandon-finalization as withdraw-after-last-battle.
12. Sortie combat tests for locked formation set and required pre-combat formation selection behavior.

### 3.5.4) Gameplay Module Layout (Code Structure Lock)
This section locks the target code organization for the main gameplay loop implementation.

Server module layout (Fastify + Drizzle):

1. Route layer
- `apps/server/src/modules/sorties/routes.ts`
	- `start`, `get`, `advance`, `choose-edge`, `withdraw`, `finalize` route handlers.
- `apps/server/src/modules/sorties/schemas.ts`
	- Zod request/response schemas and OpenAPI bindings.

2. Domain/application layer
- `apps/server/src/modules/sorties/service.ts`
	- state-machine orchestration and transition guards.
- `apps/server/src/modules/sorties/formation.ts`
	- locked formation definitions and phase validation for pre-combat selection.
- `apps/server/src/modules/sorties/resolver.ts`
	- deterministic node/combat resolution.
- `apps/server/src/modules/sorties/settlement.ts`
	- reward/EXP/resource settlement and audit creation.

3. Persistence layer
- `apps/server/src/modules/sorties/repository.ts`
	- data reads/writes for active runtime, node history, pending choices, and settlement snapshots.
- `apps/server/src/modules/sorties/idempotency.ts`
	- idempotency key verification and replay-safe response retrieval.

4. Worker integration
- `apps/worker/src/jobs/sortie-finalization.ts`
	- stale/disconnect-driven finalize-as-withdraw execution.

Client module layout (React + TanStack Query + Zustand):

1. API and cache
- `apps/client/src/features/sortie/api.ts`
	- typed REST calls for sortie endpoints.
- `apps/client/src/features/sortie/queries.ts`
	- query and mutation hooks.

2. Runtime orchestration
- `apps/client/src/features/sortie/store.ts`
	- local UI runtime state (animation progress and pending transition intent).
- `apps/client/src/features/sortie/phase-controller.ts`
	- coordinates animation delay windows with server transition calls.

3. UI contracts
- `apps/client/src/features/sortie/formation-selector.tsx`
	- pre-combat formation picker using locked formation set.
- `apps/client/src/features/sortie/views/*`
	- state-driven rendering for node, choice, combat result, and finalization screens.

Code ownership boundaries:

1. Server owns gameplay truth
- Client can only request transitions; server validates and applies state updates.

2. Client owns presentation timing
- Delay/animation sequencing is local-only and must not bypass server phase-token checks.

3. Worker owns stale runtime cleanup
- Disconnect and timeout finalization run outside the request path and remain idempotent.

### 3.5.5) Sortie Schema Shapes (Zod/OpenAPI Lock)
This section locks concrete request/response schema shapes for Milestone 3.10 implementation.

Locked enum sets:

1. Sortie lifecycle state enum
- `started`
- `navigating`
- `resolving_node`
- `awaiting_manual_choice`
- `battle_result`
- `withdrawn`
- `cleared`
- `failed`
- `finalized`

2. Formation enum
- `line_ahead`
- `eschelon`
- `diamond`
- `line_abreast`
- `double_line`

3. Finalization reason enum
- `disconnect`
- `timeout`
- `explicit`

Schema components (OpenAPI component names):

1. `SortiePhaseContext`
- Required fields:
	- `phaseToken`: string (opaque, server-issued, non-empty)
	- `expectedState`: lifecycle enum value expected by client
- Optional fields:
	- `clientPhaseIndex`: integer >= 0
	- `clientRequestId`: string (client-generated correlation id)

2. `SortieAdvanceRequest`
- Required fields:
	- `phaseContext`: `SortiePhaseContext`
- Optional fields:
	- `formationChoice`: formation enum, required only when current server phase requests pre-combat formation selection

3. `SortieChooseEdgeRequest`
- Required fields:
	- `phaseContext`: `SortiePhaseContext`
	- `chosenEdgeId`: string (must match allowed outbound edge set for current node)

4. `SortieWithdrawRequest`
- Required fields:
	- `phaseContext`: `SortiePhaseContext`

5. `SortieFinalizeRequest`
- Optional fields:
	- `reason`: finalization reason enum

6. `SortieSnapshot`
- Required fields:
	- `sortieId`: string
	- `state`: lifecycle enum
	- `worldId`: string
	- `stageId`: string
	- `fleetId`: string
	- `currentNodeId`: string nullable
	- `pendingManualChoice`: boolean
	- `phaseToken`: string
	- `updatedAt`: ISO datetime string
- Optional fields:
	- `requiredAction`: enum (`none|choose_edge|choose_formation|ack_result`)
	- `allowedEdgeIds`: string[] (present when `requiredAction=choose_edge`)
	- `acceptedFormation`: formation enum (present for combat-related phases)
	- `lastOutcome`: object containing node/combat/settlement summary

7. `SortiePhaseResult`
- Required fields:
	- `snapshot`: `SortieSnapshot`
	- `phasePayload`: object (deterministic next display payload)
- Optional fields:
	- `warnings`: string[]

Zod contract sketch (implementation reference, no behavior drift allowed):

```ts
const formationEnum = z.enum([
  "line_ahead",
  "eschelon",
  "diamond",
  "line_abreast",
  "double_line",
]);

const sortieStateEnum = z.enum([
  "started",
  "navigating",
  "resolving_node",
  "awaiting_manual_choice",
  "battle_result",
  "withdrawn",
  "cleared",
  "failed",
  "finalized",
]);

const phaseContextSchema = z.object({
  phaseToken: z.string().min(1),
  expectedState: sortieStateEnum,
  clientPhaseIndex: z.number().int().nonnegative().optional(),
  clientRequestId: z.string().min(1).optional(),
});

export const advanceRequestSchema = z.object({
  phaseContext: phaseContextSchema,
  formationChoice: formationEnum.optional(),
});

export const chooseEdgeRequestSchema = z.object({
  phaseContext: phaseContextSchema,
  chosenEdgeId: z.string().min(1),
});

export const withdrawRequestSchema = z.object({
  phaseContext: phaseContextSchema,
});

export const finalizeRequestSchema = z.object({
  reason: z.enum(["disconnect", "timeout", "explicit"]).optional(),
});
```

Validation rules (must be enforced in route + service):

1. Phase token gate
- Reject mutation when `phaseToken` does not match current runtime token.

2. State expectation gate
- Reject mutation when `expectedState` does not equal current server state.

3. Formation requirement gate
- When server phase requires formation, reject `advance` without `formationChoice`.
- When server phase does not require formation, ignore or reject `formationChoice` consistently (choose one policy and document it in OpenAPI description).

4. Manual edge gate
- Reject `choose-edge` unless runtime is awaiting manual choice.
- Reject `chosenEdgeId` not in current node's allowed edge set.

5. Ownership gate
- Authenticated user must own `sortieId`; otherwise return forbidden/not-found policy response.

Standard error code map for sortie mutation endpoints:

1. `SORTIE_PHASE_TOKEN_MISMATCH`
2. `SORTIE_STATE_MISMATCH`
3. `SORTIE_FORMATION_REQUIRED`
4. `SORTIE_FORMATION_INVALID`
5. `SORTIE_EDGE_INVALID`
6. `SORTIE_NOT_MUTABLE`
7. `SORTIE_NOT_FOUND_OR_FORBIDDEN`
8. `SORTIE_ALREADY_FINALIZED`

OpenAPI publication requirements for these schemas:

1. Register each schema in components and reference in route requestBody/response.
2. Include per-endpoint examples for:
- valid advance with formation
- valid choose-edge
- phase-token mismatch error
- formation-required error
3. Document idempotency semantics on `advance`, `choose-edge`, `withdraw`, and `finalize` descriptions.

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

