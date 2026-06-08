import { check, index, integer, pgTable, serial, text, timestamp, uniqueIndex, foreignKey, primaryKey } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { enemyFleets } from "./enemies"; // Adjust paths to your file structure

// 1. The umbrella pool identifier
export const enemyEncounterPools = pgTable(
    "enemy_encounter_pools",
    {
        id: serial("id").primaryKey(),
        name: text("name").notNull(), // e.g., 'World 1-1 Node B Pool' or 'Standard Destroyer Mob'
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    }
);

// 2. The mapping table holding your 1-6 different party variations per pool
export const enemyEncounterPoolFleets = pgTable(
    "enemy_encounter_pool_fleets",
    {
        id: serial("id").primaryKey(),
        poolId: integer("pool_id")
            .notNull()
            .references(() => enemyEncounterPools.id, { onDelete: "cascade" }),
        enemyFleetId: integer("enemy_fleet_id")
            .notNull()
            .references(() => enemyFleets.id, { onDelete: "restrict" }),
            
        // Weight determines the probability of picking this specific variant
        weight: integer("weight").notNull().default(100), 
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("encounter_pool_fleets_pool_idx").on(t.poolId),
        // Prevent putting the exact same party into the same pool twice
        uniqueIndex("encounter_pool_fleet_unique_idx").on(t.poolId, t.enemyFleetId),
        check("encounter_pool_fleets_weight_positive_chk", sql`${t.weight} > 0`),
    ]
);
