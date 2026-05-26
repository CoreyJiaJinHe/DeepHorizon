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
	- Model users, sessions, rosters, ships, equipment, fleets, resources, world progress, expeditions, combat logs.
	- Separate static game data from mutable player data.
	- Enforce server timestamps and idempotent reward settlement keys.

4. Phase 3 - Core backend services
	- Auth/session endpoints.
	- Fleet/roster/equipment endpoints.
	- Expedition settlement and reset processing via dedicated worker.
	- Combat settlement and reward write pipeline.
	- PvP ticket and opponent snapshot endpoints.

5. Phase 4 - SPA overlays
	- Build overlay-driven single-page flow.
	- Reconcile all reward-impacting state from server responses.

6. Phase 5 - Progression systems
	- Discovery/reveal mechanics for ship, equipment, routing intel.
	- Quest integration and reward hooks.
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
3. Settlement gate: idempotency keys and retry/backoff policy documented.
4. Security gate: session TTL, invalidation, rate limits, and CSRF policy documented.
5. Deploy gate: rollback and backup-restore steps validated.

### Scope Boundaries
1. Included now: web alpha architecture and execution plan.
2. Included now: constraints to support future desktop packaging.
3. Excluded now: immediate desktop packaging implementation.
4. Excluded now: monetization/payment design.