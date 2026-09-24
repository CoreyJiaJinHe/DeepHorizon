import {
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    serial,
    text,
    timestamp,
    uniqueIndex,
    foreignKey
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { rosterEntries } from "./roster";
import { users } from "./users";

// export const repairRunStatusEnum = pgEnum("repair_run_status", [
//     "running",
//     "completed",
//     "claimed",
//     "cancelled",
// ]);

// Runtime repair dock entries.
// Snapshots are immutable once a repair run starts.
export const playerRepairDocks = pgTable(
    "player_repair_docks",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        playerShipId: integer("player_ship_id").notNull(),

        dockIndex: integer("dock_index").notNull(),

        hpLostSnapshot: integer("hp_lost_snapshot").notNull(),
        shipWeightSnapshot: integer("ship_weight_snapshot").notNull(),
        shipLevelSnapshot: integer("ship_level_snapshot").notNull(),
        durationMinutesSnapshot: integer("duration_minutes_snapshot").notNull(),

        startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
        endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        rosterReference: foreignKey({
            columns: [t.userId, t.playerShipId],
            foreignColumns: [rosterEntries.userId, rosterEntries.playerShipId]
        }).onDelete("cascade"),

        userIdx: index("player_repair_docks_user_idx").on(t.userId),
        endsAtIdx: index("player_repair_docks_ends_at_idx").on(t.endsAt),

        // 1. A user can never have two ships in the exact same dock layout slot at once!
        userDockUnique: uniqueIndex("player_repair_docks_user_dock_unique_idx").on(t.userId, t.dockIndex),
        // 2. Enforce absolute bounds across all 10 potential unlocked slots (0 to 9)
        dockIndexBounds: check("player_repair_docks_dock_index_bounds_chk", sql`${t.dockIndex} between 0 and 9`),
        hpLostPositive: check("player_repair_docks_hp_lost_positive_chk", sql`${t.hpLostSnapshot} > 0`),
        shipWeightPositive: check("player_repair_docks_ship_weight_positive_chk", sql`${t.shipWeightSnapshot} > 0`),
        shipLevelPositive: check("player_repair_docks_ship_level_positive_chk", sql`${t.shipLevelSnapshot} >= 1`),
        durationPositive: check("player_repair_docks_duration_positive_chk", sql`${t.durationMinutesSnapshot} > 0`),
        endsAfterStart: check("player_repair_docks_ends_after_start_chk", sql`${t.endsAt} > ${t.startedAt}`),
    })
);
