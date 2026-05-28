import {
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    serial,
    text,
    timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { rosterEntries } from "./roster";
import { users } from "./users";

export const repairRunStatusEnum = pgEnum("repair_run_status", [
    "running",
    "completed",
    "claimed",
    "cancelled",
]);

// Runtime repair dock entries.
// Snapshots are immutable once a repair run starts.
export const playerRepairRuns = pgTable(
    "player_repair_runs",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        rosterEntryId: integer("roster_entry_id")
            .notNull()
            .references(() => rosterEntries.id, { onDelete: "restrict" }),
        status: repairRunStatusEnum("status").notNull().default("running"),
        hpLostSnapshot: integer("hp_lost_snapshot").notNull(),
        shipWeightSnapshot: integer("ship_weight_snapshot").notNull(),
        shipLevelSnapshot: integer("ship_level_snapshot").notNull(),
        durationMinutesSnapshot: integer("duration_minutes_snapshot").notNull(),
        startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
        endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
        completedAt: timestamp("completed_at", { withTimezone: true }),
        claimedAt: timestamp("claimed_at", { withTimezone: true }),
        claimIdempotencyKey: text("claim_idempotency_key"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        rosterEntryIdx: index("player_repair_runs_roster_entry_idx").on(t.rosterEntryId),
        userIdx: index("player_repair_runs_user_idx").on(t.userId),
        statusIdx: index("player_repair_runs_status_idx").on(t.status),
        endsAtIdx: index("player_repair_runs_ends_at_idx").on(t.endsAt),
        claimIdempotencyKeyIdx: index("player_repair_runs_claim_idempotency_key_idx").on(t.claimIdempotencyKey),
        hpLostPositive: check("player_repair_runs_hp_lost_positive_chk", sql`${t.hpLostSnapshot} > 0`),
        shipWeightPositive: check("player_repair_runs_ship_weight_positive_chk", sql`${t.shipWeightSnapshot} > 0`),
        shipLevelPositive: check("player_repair_runs_ship_level_positive_chk", sql`${t.shipLevelSnapshot} >= 1`),
        durationPositive: check("player_repair_runs_duration_positive_chk", sql`${t.durationMinutesSnapshot} > 0`),
        endsAfterStart: check("player_repair_runs_ends_after_start_chk", sql`${t.endsAt} > ${t.startedAt}`),
    })
);
