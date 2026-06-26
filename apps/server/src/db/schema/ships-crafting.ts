import {
    integer,
    pgEnum,
    pgTable,
    primaryKey,
    check,
    serial,
    uniqueIndex,
    timestamp,
    index,
    text
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { shipTemplates } from "./ships"
import { users } from "./users";
import { coreResourceTypes } from "./resources"

import { relations } from "drizzle-orm";

// Runtime shipyard entries.
export const shipyardSlot = pgTable(
    "shipyard_slot",
    {
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        shipTemplateCode: text("ship_template_code").notNull().references(() => shipTemplates.code, { onDelete: "cascade" }),
        shipyardIndex: integer("shipyard_index").notNull(),

        startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
        endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        // 1. A user can never have craft two ships in the exact same shipyard layout slot at once!
        primaryKey({ columns: [t.userId, t.shipyardIndex] }),
        index("player_craft_runs_user_idx").on(t.userId),
        index("player_craft_runs_ends_at_idx").on(t.endsAt),

        // 2. Enforce absolute bounds across all 10 potential unlocked slots (0 to 9)
        check("player_craft_runs_dock_index_bounds_chk", sql`${t.shipyardIndex} between 0 and 9`),
        check("player_craft_runs_ends_after_start_chk", sql`${t.endsAt} > ${t.startedAt}`),
    ]
)


// 1. Defining the Craftable Pools (Optional but recommended for strict typing)
export const craftingPoolEnum = pgEnum("crafting_pool", [
    "light",
    "heavy",
    "aviation",
    "capital",
    "misc"
]);

// 2. Map Ships to Pools (A ship can belong to one or more pools)
export const shipPoolAssignments = pgTable(
    "ship_pool_assignments",
    {
        shipTemplateCode: text("ship_template_code").notNull().references(() => shipTemplates.code, { onDelete: "cascade" }), // or "restrict" depending on the file
        pool: craftingPoolEnum("pool").notNull(),
        // Base weight/rarity factor within this pool before resource biases are applied
        // Since you mentioned a flat %, if all ships in a pool have a baseWeight of 100, 
        // they all share an equal slice of the pie. If you want a specific ship to be rarer 
        // within that pool, you can lower this value (e.g., to 10).
        baseWeight: integer("base_weight").notNull().default(100),
        craftDurationSeconds: integer("craft_duration_seconds").notNull().default(0),
    },
    (t) => [
        primaryKey({ columns: [t.shipTemplateCode, t.pool] })
    ]
);

// 3. Optional: Resource Biases (How specific resources skew a ship's chances)
// For example: A ship might get a multiplier to its weight if Steel is high.
export const shipCraftingBiases = pgTable(
    "ship_crafting_biases",
    {
        shipTemplateCode: text("ship_template_code").references(() => shipTemplates.code, { onDelete: "cascade" }), // or "restrict" depending on the file
        resourceType: coreResourceTypes("resource_type").notNull(),

        // Threshold minimum required to activate this bias multiplier (e.g., 700 Steel)
        resourceThreshold: integer("resource_threshold").notNull(),

        // Weight multiplier scaled as an integer percentage: 
        // 100 = 1.0x (No change)
        // 250 = 2.5x (Massively boosts Yamato if Steel > 700)
        // 50  = 0.5x (Reduces Hood's rate if resources are super high)
        biasMultiplier: integer("bias_multiplier").notNull().default(100),
    },
    (t) => [
        primaryKey({ columns: [t.shipTemplateCode, t.resourceType, t.resourceThreshold] }),
        check("ship_crafting_biases_threshold_chk", sql`${t.resourceThreshold} >= 0`),
        check("ship_crafting_biases_multiplier_chk", sql`${t.biasMultiplier} >= 0`),
    ]
);


export const shipPoolAssignmentsRelations = relations(shipPoolAssignments, ({ many }) => ({
    biases: many(shipCraftingBiases),
}));
