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

export const repairRunStatusEnum = pgEnum("repair_run_status", [
    "idle",
    "repairing",
    "completed",
    "locked"
]);

// Runtime repair dock entries.
// Snapshots are immutable once a repair run starts.
export const playerRepairDocks = pgTable(
    "player_repair_docks",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        
        dockIndex: integer("dock_index").notNull(),
        status: repairRunStatusEnum("status").notNull().default("locked"),

        playerShipId: integer("player_ship_id"),
        //    .references(() => rosterEntries.playerShipId, { onDelete: "set null" }),

        hpLostSnapshot: integer("hp_lost_snapshot"),
        shipWeightSnapshot: integer("ship_weight_snapshot"),
        shipLevelSnapshot: integer("ship_level_snapshot"),
        durationMinutesSnapshot: integer("duration_minutes_snapshot"),

        startedAt: timestamp("started_at", { withTimezone: true }),
        endsAt: timestamp("ends_at", { withTimezone: true }),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userIdx: index("player_repair_docks_user_idx").on(t.userId),
        endsAtIdx: index("player_repair_docks_ends_at_idx").on(t.endsAt),

        // 1. A user can never have two records for the exact same dock layout slot index!
        userDockUnique: uniqueIndex("player_repair_docks_user_dock_unique_idx").on(t.userId, t.dockIndex),
        
        // 2. Enforce absolute bounds across all 10 potential slots (0 to 9)
        dockIndexBounds: check("player_repair_docks_dock_index_bounds_chk", sql`${t.dockIndex} between 0 and 9`),
        // COMPOSITE FOREIGN KEY: Matches the (userId, playerShipId) unique constraint on roster_entries
        userShipFk: foreignKey({
            columns: [t.userId, t.playerShipId],
            foreignColumns: [rosterEntries.userId, rosterEntries.playerShipId],
            name: "repair_docks_user_ship_fk"
        }).onDelete("set null"),
        
        // 3. Conditional constraints allowing nulls when idle/locked, validating bounds when active
        hpLostPositive: check("player_repair_docks_hp_lost_positive_chk", sql`${t.hpLostSnapshot} IS NULL OR ${t.hpLostSnapshot} > 0`),
        shipWeightPositive: check("player_repair_docks_ship_weight_positive_chk", sql`${t.shipWeightSnapshot} IS NULL OR ${t.shipWeightSnapshot} > 0`),
        shipLevelPositive: check("player_repair_docks_ship_level_positive_chk", sql`${t.shipLevelSnapshot} IS NULL OR ${t.shipLevelSnapshot} >= 1`),
        durationPositive: check("player_repair_docks_duration_positive_chk", sql`${t.durationMinutesSnapshot} IS NULL OR ${t.durationMinutesSnapshot} > 0`),
        endsAfterStart: check("player_repair_docks_ends_after_start_chk", sql`${t.endsAt} IS NULL OR ${t.endsAt} > ${t.startedAt}`),
    })
);