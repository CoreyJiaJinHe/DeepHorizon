import { integer, pgTable, serial, text, uniqueIndex, check, pgEnum } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { shipTemplates } from "./ships";

export const dropTargetTypeEnum = pgEnum("drop_target_type", ["single_ship", "ship_class"]);

export const dropPools = pgTable("drop_pools", {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(), // e.g., "World_1-4_Boss_Pool"
});

export const dropPoolItems = pgTable(
    "drop_pool_items",
    {
        id: serial("id").primaryKey(),
        dropPoolId: integer("drop_pool_id")
            .notNull()
            .references(() => dropPools.id, { onDelete: "cascade" }),
        
        targetType: dropTargetTypeEnum("target_type").notNull().default("single_ship"),

        // Nullable fields depending on targetType
        shipTemplateCode: text("ship_template_code").references(() => shipTemplates.code, { onDelete: "cascade" }), // or "restrict" depending on the file
        shipClass: text("ship_class"), // e.g., "Fletcher"

        weight: integer("weight").notNull().default(100),
    },
    (t) => [
        // 1. Ensure weight safety
        check("drop_pool_items_weight_positive_chk", sql`${t.weight} > 0`),

        // 2. POLYMORPHIC INTEGRITY GUARDRAIL:
        // Enforce that single_ship has a template ID, and ship_class has a class string.
        check(
            "drop_pool_items_target_exclusivity_chk",
            sql`(${t.targetType} = 'single_ship' and ${t.shipTemplateCode} is not null and ${t.shipClass} is null) or 
                (${t.targetType} = 'ship_class' and ${t.shipTemplateCode} is null and ${t.shipClass} is not null)`
        ),

        // 3. Prevent duplicate target configurations inside the exact same pool
        uniqueIndex("drop_pool_items_single_unique_idx")
            .on(t.dropPoolId, t.shipTemplateCode)
            .where(sql`${t.shipTemplateCode} is not null`),
            
        uniqueIndex("drop_pool_items_class_unique_idx")
            .on(t.dropPoolId, t.shipClass)
            .where(sql`${t.shipClass} is not null`),
    ]
);