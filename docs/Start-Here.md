# Start Here

This is the shortest path to run the project foundation locally.

## 1) Prerequisites

- Node.js 20 or newer
- pnpm 10
- PostgreSQL reachable from local machine

Quick checks:

```bash
node -v
pnpm -v
```

## 2) Required Environment Values

Use the root template file:

- `.env.example`

Create runtime env files for services:

- `apps/server/.env`
- `apps/worker/.env`

Minimum required values:

```dotenv
DATABASE_URL=postgres://postgres:postgres@localhost:5432/deephorizon_game
SESSION_SECRET=change-me
APP_TIMEZONE=UTC
DAILY_RESET_HOUR_UTC=0
PORT=3001
HOST=127.0.0.1
```

Notes:

- `SESSION_SECRET` is required by server auth/session workflows.
- `DATABASE_URL` must point to a running PostgreSQL instance.
- Keep real secrets out of source control.

## 3) Install Dependencies

From repository root:

```bash
pnpm install
```

## 4) Database Commands

From repository root:

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
# or one-shot sync:
pnpm db:sync
```

Expected behavior:

- `db:generate` creates/updates migration SQL from schema changes.
- `db:migrate` applies pending migrations to PostgreSQL.
- `db:seed` inserts or upserts local test data.
- `db:sync` runs generate + migrate + seed in one command.

Reference docs for posterity:

- Schema details: `docs/Schema-Reference.md`
- Drizzle migration system: `docs/Drizzle-Migrations-Guide.md`
- Seed validation checklist: `docs/Seed-Verification-Checklist.md`

## 5) Start Dev Services

Run these in separate terminals from repository root:

```bash
pnpm --filter @kancolle/server dev
pnpm --filter @kancolle/worker dev
pnpm --filter client dev -- --host 127.0.0.1 --port 5173
```

You can also use VS Code Run and Debug compound launches from `.vscode/launch.json`.

## 6) Smoke Checks

Once services are up:

- API health: http://127.0.0.1:3001/health
- OpenAPI docs: http://127.0.0.1:3001/docs
- Fleet placeholder: http://127.0.0.1:3001/api/fleets/placeholder
- Client app: http://127.0.0.1:5173

## 7) Troubleshooting Checklist

### A) Database issues

Symptoms:

- `pnpm db:migrate` hangs or fails
- worker heartbeat fails
- server fails early with `DATABASE_URL is required` or DB connection errors

Checks:

1. Confirm PostgreSQL is running.
2. Confirm port 5432 is reachable.
3. Confirm `DATABASE_URL` exactly matches local DB credentials/database name.
4. Re-run:

```bash
pnpm db:generate
pnpm db:migrate
```

### B) Server issues

Symptoms:

- server does not start
- `/health` unavailable

Checks:

1. Confirm `apps/server/.env` exists and includes required keys.
2. Confirm no port conflict on `PORT` (default 3001).
3. Start server directly:

```bash
pnpm --filter @kancolle/server dev
```

### C) Worker issues

Symptoms:

- worker exits immediately
- heartbeat logs indicate failure

Checks:

1. Confirm `apps/worker/.env` exists.
2. Confirm `DATABASE_URL` is valid and DB is reachable.
3. Start worker directly:

```bash
pnpm --filter @kancolle/worker dev
```

### D) Client issues

Symptoms:

- Vite server does not start
- browser cannot open 5173

Checks:

1. Start client directly:

```bash
pnpm --filter client dev -- --host 127.0.0.1 --port 5173
```

2. Confirm nothing else is using port 5173.
3. If needed, change port and retry.

### E) General workspace issues

Symptoms:

- scripts fail unexpectedly

Checks:

1. Run from repository root.
2. Refresh dependencies:

```bash
pnpm install
```

3. Validate baseline:

```bash
pnpm typecheck
pnpm lint
pnpm test
```

## 8) If You Are Stuck

Collect these outputs before asking for help:

1. Exact command run
2. Full terminal error output
3. Current `.env` values (redact secrets)
4. Results of:

```bash
node -v
pnpm -v
pnpm db:migrate
```

## 9) Daily Workflow (60-Second Routine)

Use this sequence each time you start work.

1. Pull latest changes and refresh deps (if lockfile changed):

```bash
pnpm install
```

2. Ensure database is running, then apply latest migrations:

```bash
pnpm db:migrate
```

3. Start all services (separate terminals or VS Code compound launch):

```bash
pnpm --filter @kancolle/server dev
pnpm --filter @kancolle/worker dev
pnpm --filter client dev -- --host 127.0.0.1 --port 5173
```

4. Quick validation (30 seconds):

- `http://127.0.0.1:3001/health`
- `http://127.0.0.1:3001/docs`
- `http://127.0.0.1:5173`

5. Before pushing changes, run quality gates:

```bash
pnpm typecheck
pnpm lint
pnpm test
```

6. End of session:

- Stop server, worker, and client terminals.
- Keep DB running if you will return soon; stop it if you are done for the day.
