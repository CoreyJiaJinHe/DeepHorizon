# Drizzle Migrations Guide

This document explains the purpose of files under apps/server/drizzle and how to work with them safely.

## Folder Layout

- apps/server/drizzle/0000_third_black_queen.sql
- apps/server/drizzle/0001_dusty_hex.sql
- apps/server/drizzle/0002_woozy_la_nuit.sql
- apps/server/drizzle/meta/_journal.json
- apps/server/drizzle/meta/0000_snapshot.json
- apps/server/drizzle/meta/0001_snapshot.json
- apps/server/drizzle/meta/0002_snapshot.json

## What Each File Type Means

### Numbered SQL files

Example: 0001_dusty_hex.sql

Purpose:
- Immutable migration steps applied to the database in sequence.
- Each file should be treated as historical record once applied.

Contains:
- CREATE TYPE
- CREATE TABLE
- ALTER TABLE with foreign keys
- CREATE INDEX
- CHECK constraints

Rule:
- Do not manually edit old applied migrations unless doing a controlled fix in a disposable environment.
- New schema changes should normally produce a new migration file.

### meta/_journal.json

Purpose:
- Drizzle migration timeline metadata used to determine migration order and tags.

Contains:
- Entry index
- Tag name
- Timestamp
- Version markers

Rule:
- Keep this in sync with migration files.
- Avoid manual edits unless repairing a broken local state and only with intent.

### meta/*_snapshot.json

Purpose:
- Snapshot of schema model at each migration generation point.
- Used by Drizzle to compute diffs for future migrations.

Rule:
- Commit snapshots with migrations.
- Do not hand-edit snapshots.

## Typical Workflow

1. Edit schema files under apps/server/src/db/schema.
2. Generate migration.
3. Apply migration.
4. Seed test data as needed.
5. Re-run migrate to verify no-op behavior.

Commands from repository root:
- pnpm db:generate
- pnpm db:migrate
- pnpm db:seed
- pnpm db:sync

## About db:sync

db:sync runs generate + migrate + seed together.

Use when:
- You made meaningful schema changes and want fast local reset/update.

Do not use when:
- You only changed API/service logic and do not need DB changes.

## Current Migration Chain in This Repo

- 0000_third_black_queen.sql
  - Initial base users table.
- 0001_dusty_hex.sql
  - Core gameplay schema expansion.
- 0002_woozy_la_nuit.sql
  - Added equipment upgrade costs table and related constraints.

## Safety Practices

1. Keep migrations additive and explicit.
2. Verify migrate works on a clean DB and on existing DB.
3. Re-run migrate and confirm no-op success.
4. Keep seed idempotent using upsert or conflict-ignore patterns.
5. Prefer service-layer ownership checks when cross-owner composite FKs are intentionally deferred.

## Common Failure Modes

1. Circular imports in schema modules
- Symptom: resourceTypes is not a function or cannot access before initialization.
- Fix: import enums directly from source module, not schema barrel exports.

2. Migration ordering dependency errors
- Symptom: FK cannot be created due to missing unique target or object order.
- Fix: split into supporting index/constraint migration then FK migration.

3. Drift between migrations and snapshots
- Symptom: unexpected migration diffs.
- Fix: regenerate from a clean, committed state and avoid manual snapshot edits.

## Quick Validation Checklist

- db:generate completes.
- db:migrate completes.
- db:seed completes.
- db:migrate re-run is a no-op.
- Drizzle Studio shows expected tables, indexes, and constraints.
