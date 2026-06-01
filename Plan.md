## Plan: Kancolle Clone Tentative Name: Deep Horizon - Locked Execution Plan

This file is the canonical high-level plan for implementation. It reflects all current decisions and supersedes older planning notes.

### Locked Decisions
1. Architecture: web-first, server-authoritative, monorepo.
2. Backend runtime: Node.js + TypeScript.
3. Database: PostgreSQL.
4. API style: REST with OpenAPI docs/contracts.
5. Validation: Zod schemas shared between client and server.
6. Auth for alpha: username/password only, cookie-based server sessions.
7. Scheduler model: dedicated worker process from day 1 (not in-process scheduler).
8. Deployment target: self-hosted VPS.
9. Future desktop target: standalone Windows .exe, Electron-first after web alpha stability.

### Concrete Stack
1. Frontend: React 18 + Vite.
2. Client state: TanStack Query + Zustand.
3. Backend framework: Fastify.
4. ORM and migrations: Drizzle ORM + Drizzle Kit.
5. Testing: Vitest + React Testing Library + API integration tests.
6. Logging: Pino JSON logs.
7. Runtime/process management: PM2.
8. Reverse proxy/TLS: Nginx + Let's Encrypt.
9. CI: GitHub Actions.

### Phase Plan
1. Phase 0 - Foundation lock
	- Freeze stack and API contract style.
	- Freeze timezone/reset behavior and settlement idempotency rules.

2. Phase 1 - Monorepo bootstrap
	- Create apps/client, apps/server, packages/shared, packages/config.
	- Establish TypeScript/lint/test standards and environment conventions.
	- Set up PostgreSQL migrations and local bootstrap.

3. Phase 2 - Data contracts
	- Model users, sessions, rosters, ships, equipment, fleets, resources, world progress, sorties, quests, expeditions, combat logs.
	- Separate static game data from mutable player data.
	- Enforce server timestamps and idempotent reward settlement keys.
	- Model navigatable node route contracts (auto vs manual branch selection) and active sortie runtime state.
	- Persist phase-transition checkpoints so frontend delay/animation sequencing remains synchronized with server-authoritative state.
	- Define quest objective contracts as data: kill target count, map/stage enter, stage clear targets, and stage clear minimum-grade targets (`X+`) using grades `SS`, `S`, `A`, `B`, `C`, `D`, `F`.
	- Define quest cadences: daily, weekly, monthly, yearly, and one-time.
	- Define chain quest sequencing rules so chained quests unlock in strict order.
	- Persist ship growth inputs/contracts:
		- mutable per-ship stats and consumables on roster rows,
		- per-template stat caps,
		- level EXP threshold curve.

4. Phase 3 - Core backend services
	- Auth/session endpoints.
	- Account creation and login/logout session lifecycle endpoints.
	- Fleet/roster/equipment endpoints.
	- Sortie runtime endpoints for start/advance/manual-node-choice/withdraw/finalize.
	- Add active-sortie bootstrap endpoint so client checks in-progress sortie before entering gameplay.
	- Lock explicit sortie phase-context and formation request/response schema shapes in the detailed implementation plan before coding Milestone 3.10.
	- Enforce pre-combat formation selection using locked set: line_ahead, eschelon, diamond, line_abreast, double_line.
	- Enforce phase-token validation so client-side delays/animations do not mutate authoritative progression by themselves.
	- Differentiate interruption causes:
		- server interruption/outage keeps sortie resumable.
		- player quit/close (abandon) finalizes as withdraw-after-last-battle.
	- Quest listing, progress projection, and claim endpoints with idempotent rewards.
	- Progression clear-record endpoints with grade capture (`SS`, `S`, `A`, `B`, `C`, `D`, `F`) for grade-qualified quest objectives.
	- Expedition settlement and reset processing via dedicated worker.
	- Combat settlement and reward write pipeline.
	- Ship growth services:
		- duplicate-consumption growth for firepower/torpedo/aa/armor,
		- random +1 level-up growth for firepower/torpedo/aa/armor,
		- linear level-up mapping for evasion/asw/los to cap at level 100,
		- cap-clamped stat writes based on per-template caps.
	- PvP ticket and opponent snapshot endpoints.
	- Lock and publish a complete OpenAPI endpoint catalog by feature interface.
	- Maintain an OpenAPI-first endpoint contract matrix (method/path/auth/idempotency/request/response) as the implementation source of truth.

5. Phase 4 - SPA overlays
	- Build overlay-driven single-page flow.
	- Reconcile all reward-impacting state from server responses.
	- Expose quest cadence tabs and chain-lock state from server responses only.

6. Phase 5 - Progression systems
	- Discovery/reveal mechanics for ship, equipment, routing intel.
	- Mixed world progression flow where some nodes are auto-routed and some nodes are player-navigatable by explicit edge choice.
	- Pre-combat formation choice is part of sortie phase flow and is validated server-side before combat resolution.
	- Quest integration and reward hooks across kill, stage enter, stage clear, and grade-qualified clear events.
	- Recurring cadence assignment/reset handling (daily/weekly/monthly/yearly) and one-time quest permanence.
	- Chain quest unlock progression and gating behavior.
	- Operation/world progression.

7. Phase 6 - VPS hardening
	- HTTPS, process supervision, backups, monitoring.
	- Rate limiting and replay protection.
	- Economy anomaly checks.

8. Phase 7 - Desktop future
	- Keep client shell-agnostic.
	- Package as Electron desktop app after web alpha stabilizes.

### Readiness Gates Before Coding Each Phase
1. Contract gate: OpenAPI endpoints and error schema agreed.
2. Time gate: reset time, timezone, and DST behavior documented.
	- Includes daily, weekly, monthly, and yearly quest reset boundary rules.
3. Settlement gate: idempotency keys and retry/backoff policy documented.
	- Includes idempotent quest claim semantics.
4. Security gate: session TTL, invalidation, rate limits, and CSRF policy documented.
   - Includes cookie-session settings (`HttpOnly`, `Secure` in production, `SameSite=Lax`) and account/session revocation endpoints.
5. Deploy gate: rollback and backup-restore steps validated.
6. Gameplay runtime gate: manual-node edge validation, sortie phase-token synchronization, active-sortie bootstrap check, and differentiated interruption handling (resume vs abandon-finalize) validated.

### Endpoint Rollout Lock
1. P0: auth/bootstrap, core roster-fleet-equipment routes, world/sortie/progression loop.
2. P1: session hardening, presets, quests, timer systems, base growth routes.
3. P2: audit/history, PvP, and non-critical detail routes.

### Gameplay Module Layout Lock
1. Server: layered module structure for sortie routes, schemas, state-machine service, formation rules, deterministic resolver, settlement, repository, and idempotency handling.
2. Client: feature module for sortie API hooks, phase controller, local presentation state, and formation selector UI.
3. Worker: dedicated sortie lifecycle job for abandon-finalization and retention cleanup (without auto-finalizing server-outage interruptions).

### Scope Boundaries
1. Included now: web alpha architecture and execution plan.
2. Included now: constraints to support future desktop packaging.
3. Excluded now: immediate desktop packaging implementation.
4. Excluded now: monetization/payment design.