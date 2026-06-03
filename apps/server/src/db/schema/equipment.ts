import {
    check,
    integer,
    pgEnum,
    pgTable,
    primaryKey,
    serial,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { resourceTypes } from "./resources";

// Categorical stats
export const equipmentSpeedEnum = pgEnum("equipment_speed", [
    "fastest",
    "fast",
    "slow",
    "slowest",
]);

export const equipmentRangeEnum = pgEnum("equipment_range", [
    "short",
    "medium",
    "long",
    "very_long",
]);

// Numeric stat keys (create rows only for stats the item actually has)
export const equipmentStatKeyEnum = pgEnum("equipment_stat_key", [
    "firepower",
    "torpedo",
    "aa",
    "armor",
    "evasion",
    "asw",
    "los",
    "luck",
]);

// Shared mechanic hook for unique gameplay behavior.
// Multiple items can map to the same behavior key.
export const equipmentBehaviorKeyEnum = pgEnum("equipment_behavior_key", [
    "none",
    "jet_plane",
    "opening_torpedo",
    "night_carrier_capable",
]);

// Broad classification tags used by filters and composition checks.
export const equipmentTagEnum = pgEnum("equipment_tag", [
    "airborne",
    "anti_sub",
    "radar",
    "recon",
    "fighter",
    "bomber",
    "torpedo",
    "main_gun",
    "secondary_gun",
    "aa_gun",
    "landing_craft",
    "auxiliary",
    "drum",
    "special_ammo",
    "armor",
    "crew",
    "shell",
    "other",
    "special"
]);
//Rarity: 1-6, where 6 is the rarest. In words that is: common, uncommon, rare, elite, super rare, legendary
//Code: a unique identifier for the item, e.g. "61cm_quad_torpedo". 
//This is what you use to reference the item in code, and it should never change once set. The name and description can change, but the code should be stable.


// equipmentTemplates stores stable item identity and baseline data.
// Use code as the permanent item key for saves, drops, and recipes.
// Use behaviorKey for shared mechanic logic (for example, all jets).
// Use stats and tags tables for optional per-item values instead of many nullable columns.
export const equipmentTemplates = pgTable(
    "equipment_templates",
    {
        id: serial("id").primaryKey(),
        code: text("code").notNull(),
        name: text("name").notNull(),
        description: text("description").notNull(),
        type: equipmentTagEnum("type").notNull(),
        rarity: integer("rarity").notNull(),
        behaviorKey: equipmentBehaviorKeyEnum("behavior_key").notNull().default("none"),
        speed: equipmentSpeedEnum("speed"),
        range: equipmentRangeEnum("range"),
        maxUpgradeLevel: integer("max_upgrade_level").notNull().default(10),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        codeUnique: uniqueIndex("equipment_templates_code_idx").on(t.code),
        maxUpgradeLevelBounds: check(
            "equipment_templates_max_upgrade_level_bounds_chk",
            sql`${t.maxUpgradeLevel} between 0 and 10`
        ),
    })
);

export const equipmentTemplateStats = pgTable(
    "equipment_template_stats",
    {
        equipmentTemplateId: integer("equipment_template_id")
            .notNull()
            .references(() => equipmentTemplates.id, { onDelete: "cascade" }),
        statKey: equipmentStatKeyEnum("stat_key").notNull(),
        statValue: integer("stat_value").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.equipmentTemplateId, t.statKey] }),
    })
);

//Why the fuck is this separate from equipmentTemplate
// export const equipmentTemplateTags = pgTable(
//     "equipment_template_tags",
//     {
//         equipmentTemplateId: integer("equipment_template_id")
//             .notNull()
//             .references(() => equipmentTemplates.id, { onDelete: "cascade" }),
//         tag: equipmentTagEnum("tag").notNull(),
//     },
//     (t) => ({
//         pk: primaryKey({ columns: [t.equipmentTemplateId, t.tag] }),
//     })
// );

// Optional stat deltas applied per upgrade level for each template.
// Insert rows only for levels/stat keys that actually change.
export const equipmentTemplateUpgradeStats = pgTable(
    "equipment_template_upgrade_stats",
    {
        equipmentTemplateId: integer("equipment_template_id")
            .notNull()
            .references(() => equipmentTemplates.id, { onDelete: "cascade" }),
        upgradeLevel: integer("upgrade_level").notNull(),
        statKey: equipmentStatKeyEnum("stat_key").notNull(),
        statDelta: integer("stat_delta").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.equipmentTemplateId, t.upgradeLevel, t.statKey] }),
        upgradeLevelBounds: check(
            "equipment_template_upgrade_stats_level_bounds_chk",
            sql`${t.upgradeLevel} between 0 and 10`
        ),
    })
);

export const equipmentTemplateUpgradeCosts = pgTable(
    "equipment_template_upgrade_costs",
    {
        equipmentTemplateId: integer("equipment_template_id")
            .notNull()
            .references(() => equipmentTemplates.id, { onDelete: "cascade" }),
        upgradeLevel: integer("upgrade_level").notNull(),
        resourceType: resourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.equipmentTemplateId, t.upgradeLevel, t.resourceType] }),
        upgradeLevelBounds: check(
            "equipment_template_upgrade_costs_level_bounds_chk",
            sql`${t.upgradeLevel} between 0 and 10`
        ),
        amountPositive: check(
            "equipment_template_upgrade_costs_amount_positive_chk",
            sql`${t.amount} > 0`
        ),
    })
);