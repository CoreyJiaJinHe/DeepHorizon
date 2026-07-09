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
    index,
    boolean,
    real,
    foreignKey
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { resourceTypes } from "./resources";
import {
    nationalityEnum, 
    equipmentRangeEnum, 
    equipmentSpeedEnum, 
    equipmentTagEnum, 
    equipmentBehaviorKeyEnum, 
    equipmentStatKeyEnum} 
from "./enums";

// // Categorical stats
// export const equipmentSpeedEnum = pgEnum("equipment_speed", [
//     "fastest",
//     "fast",
//     "slow",
//     "slowest",
// ]);

// export const equipmentRangeEnum = pgEnum("equipment_range", [
//     "shortest",
//     "short",
//     "medium",
//     "long",
//     "very_long",
// ]);

// // Numeric stat keys (create rows only for stats the item actually has)
// export const equipmentStatKeyEnum = pgEnum("equipment_stat_key", [
//     "firepower",
//     "torpedo",
//     "aa",
//     "armor",
//     "evasion",
//     "asw",
//     "los",
//     "luck",
// ]);

// // Shared mechanic hook for unique gameplay behavior.
// // Multiple items can map to the same behavior key.
// export const equipmentBehaviorKeyEnum = pgEnum("equipment_behavior_key", [
//     "none",
//     "jet_plane_strike",
//     "initial_air_battle",
//     "bomb_strike",
//     "surface_strike",
//     "torpedo_strike",
//     "opening_torpedo",
//     "opening_anti_sub",
//     "night_carrier_capable",
//     "smoke_screen",
    
// ]);

// // Broad classification tags used by filters and composition checks.
// export const equipmentTagEnum = pgEnum("equipment_tag", [
//     "airborne",
//     "anti_sub",
//     "radar",
//     "recon",
//     "fighter",
//     "dive_bomber",
//     "bomber",   //This needs to be removed later. There is a strange ghost involving bomber.
//     "torpedo_bomber",
//     "main_gun_small",   // Destroyer caliber (e.g., 120mm - 130mm)
//     "main_gun_medium",  // Cruiser caliber (e.g., 140mm - 203mm)
//     "main_gun_large",   // Battleship/Capital caliber (e.g., 280mm - 460mm)
//     "torpedo",
//     "secondary_gun_small",
//     "secondary_gun_medium",

//     "aa_gun",
//     "landing_craft",
//     "auxiliary",
//     "auxiliary_resource",
//     "drum",
//     "special_ammo",
//     "armor",
//     "crew",
//     "shell",
//     "other",
//     "special"
// ]);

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
        code: text("code").notNull().unique(), // e.g., "wpn_dd_127mm_twin_1928_base"
        name: text("name").notNull(),
        description: text("description").notNull(),
        type: equipmentTagEnum("type").notNull(),
        rarity: integer("rarity").notNull(),
        behaviorKey: equipmentBehaviorKeyEnum("behavior_key").notNull().default("none"),
        speed: equipmentSpeedEnum("speed"),
        range: equipmentRangeEnum("range"),
        
        serviceYear: integer("service_year").notNull().default(1900),
        nationality: nationalityEnum("nationality").notNull().default("Unknown"),

        maxUpgradeLevel: integer("max_upgrade_level").notNull().default(10),
        statMultiplierPerLevel: real("stat_multiplier_per_level").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),

        isAbyssalGear: boolean("is_abyssal_gear").notNull().default(false),
        isCraftable: boolean("is_craftable").notNull().default(false),
    },
    (t) => [
        uniqueIndex("equipment_templates_code_idx").on(t.code),
        check(
            "equipment_templates_max_upgrade_level_bounds_chk",
            sql`${t.maxUpgradeLevel} between 0 and 10`
        ),
    ]
);

export const equipmentTemplateStats = pgTable(
    "equipment_template_stats",
    {
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
        statKey: equipmentStatKeyEnum("stat_key").notNull(),
        statValue: integer("stat_value").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.equipmentTemplateCode, t.statKey] }),
    })
);

// Optional stat deltas applied per upgrade level for each template.
// Insert rows only for levels/stat keys that actually change.
export const equipmentTemplateUpgradeStats = pgTable(
    "equipment_template_upgrade_stats",
    {
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
        upgradeLevel: integer("upgrade_level").notNull(),
        statKey: equipmentStatKeyEnum("stat_key").notNull(),
        statDelta: integer("stat_delta").notNull(),
    },
    (t) => [
        primaryKey({ columns: [t.equipmentTemplateCode, t.upgradeLevel, t.statKey] }),
        check(
            "equipment_template_upgrade_stats_level_bounds_chk",
            sql`${t.upgradeLevel} between 0 and 10`
        ),
    ]
);

export const equipmentTemplateUpgradeCosts = pgTable(
    "equipment_template_upgrade_costs",
    {
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
        upgradeLevel: integer("upgrade_level").notNull(),
        resourceType: resourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.equipmentTemplateCode, t.upgradeLevel, t.resourceType] }),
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

export const equipmentEvolutions = pgTable(
    "equipment_evolutions",
    {
        // The equipment being upgraded/sacrificed at max level (e.g., base gun)
        sourceEquipmentTemplateCode: text("source_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

        // The next model being generated (e.g., Mk2 version)
        targetEquipmentTemplateCode: text("target_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.sourceEquipmentTemplateCode, t.targetEquipmentTemplateCode] }),
    })
);

// 🌟 NEW STRUCTURE: Fodder / Duplicate Gear Upgrade Cost tracking
export const equipmentTemplateUpgradeFodderCosts = pgTable(
    "equipment_template_upgrade_fodder_costs",
    {
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
        upgradeLevel: integer("upgrade_level").notNull(),
        
        // The specific item required to be spent from player inventory (e.g., a duplicate base gun)
        fodderEquipmentTemplateCode: text("fodder_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
        quantity: integer("quantity").notNull().default(1),
    },
    (t) => [
        primaryKey({name: "pk_eq_upgrade_fodder_costs",
             columns: [t.equipmentTemplateCode, t.upgradeLevel, t.fodderEquipmentTemplateCode] }),
        // 🛠️ Explicitly name the first foreign key
        foreignKey({
            name: "fk_eq_upgrade_main_code",
            columns: [t.equipmentTemplateCode],
            foreignColumns: [equipmentTemplates.code]
        }).onDelete("cascade"),

        // 🛠️ Explicitly name the second foreign key differently
        foreignKey({
            name: "fk_eq_upgrade_fodder_code",
            columns: [t.fodderEquipmentTemplateCode],
            foreignColumns: [equipmentTemplates.code]
        }).onDelete("cascade"),
        
        check(
            "eq_tm_upg_fod_lvl_bds_chk",
            sql`${t.upgradeLevel} between 1 and 10`
        ),
        check(
            "eq_tm_upg_fod_qty_positive_chk",
            sql`${t.quantity} > 0`
        ),
    ]
);


// STATIC RECIPES TABLE
// Holds the fixed material price to craft a specific weapon template.
// Only templates with `isCraftable: true` will look up rows here.
export const equipmentRecipes = pgTable(
    "equipment_recipes",
    {
        id: serial("id").primaryKey(),

        // 🌟 2. Move away from templateID and point to the string code
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .unique()
            .references(() => equipmentTemplates.code, { onDelete: "cascade", onUpdate: "cascade" }),

        // equipmentTemplateId: integer("equipment_template_id")
        //     .primaryKey() // One row per equipment template
        //     .references(() => equipmentTemplates.id, { onDelete: "cascade" }),
            
        fuel: integer("fuel").notNull().default(0),
        ammo: integer("ammo").notNull().default(0),
        steel: integer("steel").notNull().default(0),
        bauxite: integer("bauxite").notNull().default(0),
        rareEarths: integer("rareearths").notNull().default(0)
    },
    (t) => [
        index("equipment_recipes_template_code_idx").on(t.equipmentTemplateCode),
        // Optional database checks to ensure costs are never negative
        check("recipes_fuel_positive_chk", sql`${t.fuel} >= 0`),
        check("recipes_ammo_positive_chk", sql`${t.ammo} >= 0`),
        check("recipes_steel_positive_chk", sql`${t.steel} >= 0`),
        check("recipes_bauxite_positive_chk", sql`${t.bauxite} >= 0`),
        check("recipes_rareEarths_positive_chk", sql`${t.rareEarths} >= 0`),
    ]
);