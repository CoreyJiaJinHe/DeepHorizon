import {
    integer,
    pgEnum,
    pgTable,
    primaryKey,
    check
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {shipTemplates} from "./ships"
import {coreResourceTypes} from "./resources"

import { relations } from "drizzle-orm";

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
        shipTemplateId: integer("ship_template_id")
            .notNull()
            .references(() => shipTemplates.id, { onDelete: "cascade" }),
        pool: craftingPoolEnum("pool").notNull(),
        // Base weight/rarity factor within this pool before resource biases are applied
        // Since you mentioned a flat %, if all ships in a pool have a baseWeight of 100, 
        // they all share an equal slice of the pie. If you want a specific ship to be rarer 
        // within that pool, you can lower this value (e.g., to 10).
        baseWeight: integer("base_weight").notNull().default(100),
    },
    (t) => [
        primaryKey({ columns: [t.shipTemplateId, t.pool] })
    ]
);

// 3. Optional: Resource Biases (How specific resources skew a ship's chances)
// For example: A ship might get a multiplier to its weight if Steel is high.
export const shipCraftingBiases = pgTable(
    "ship_crafting_biases",
    {
        shipTemplateId: integer("ship_template_id")
            .notNull()
            .references(() => shipTemplates.id, { onDelete: "cascade" }),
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
        primaryKey({ columns: [t.shipTemplateId, t.resourceType, t.resourceThreshold] }),
        check("ship_crafting_biases_threshold_chk", sql`${t.resourceThreshold} >= 0`),
        check("ship_crafting_biases_multiplier_chk", sql`${t.biasMultiplier} >= 0`),
    ]
);


export const shipPoolAssignmentsRelations = relations(shipPoolAssignments, ({ many }) => ({
    biases: many(shipCraftingBiases),
}));