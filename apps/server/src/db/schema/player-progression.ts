import {
    boolean,
    check,
    index,
    integer,
    pgTable,
    serial,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "../schema";
import { worldStages } from "./world";

export const playerWorldProgression = pgTable(
    "player_world_progression",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        worldStageId: integer("world_stage_id").notNull().references(() => worldStages.id, { onDelete: "cascade" }),
        clearCount: integer("clear_count").notNull().default(0),
        isCleared: boolean("is_cleared").notNull().default(false),
        unlockedAt: timestamp("unlocked_at", { withTimezone: true }).defaultNow().notNull(),
        firstClearedAt: timestamp("first_cleared_at", { withTimezone: true }),
        lastClearedAt: timestamp("last_cleared_at", { withTimezone: true }),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("player_world_progression_user_idx").on(t.userId),
        index("player_world_progression_world_stage_idx").on(t.worldStageId),
        uniqueIndex("player_world_progression_user_stage_unique_idx").on(t.userId, t.worldStageId),
        check("player_world_progression_clear_count_non_negative_chk", sql`${t.clearCount} >= 0`),
        check(
            "player_world_progression_is_cleared_requires_clears_chk",
            sql`(${t.isCleared} = false) or (${t.clearCount} >= 1)`
        ),
    ]
);

// TODO(progression-rules): Enforce progression in service logic.
// 1) Unlock Stage 1 when a new world is unlocked.
// 2) Unlock stage N+1 only after stage N is cleared according to world_stages.clearsRequired.
// 3) Special stages should not block next-world unlock unless explicitly configured.