import {
    boolean,
    check,
    foreignKey,
    index,
    integer,
    jsonb,
    pgTable,
    primaryKey,
    real,
    serial,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
    nationalityEnum,
    equipmentRangeEnum,
    equipmentSpeedEnum,
    equipmentTagEnum,
    equipmentBehaviorKeyEnum,
    equipmentStatKeyEnum,
    allResourceTypes,
} from "../schema/enums";

// ----------------------------------------------------------------------
// 1. TypeScript Types for JSONB Structures
// ----------------------------------------------------------------------

export type EquipmentStatKey = typeof equipmentStatKeyEnum.enumValues[number];
export type ResourceTypeKey = typeof allResourceTypes.enumValues[number];

/** Base stats map (e.g., { firepower: 12, torpedo: 5, aa: 2 }) */
export type EquipmentStatsMap = Partial<Record<EquipmentStatKey, number>>;

/** Discrete Stat Boost triggered at a specific upgrade level (e.g., Level 4 -> +2 Firepower) */
export type StatMilestone = {
    level: number;
    stats: EquipmentStatsMap;
};

/** Individual resource cost entry */
export type ResourceCostsMap = Partial<Record<ResourceTypeKey, number>>;

/** Resource cost tiers spanning level bands (e.g., levels 1 to 5 cost X per level) */
export type UpgradeTierRequirement = {
    fromLevel: number;
    toLevel: number;
    resourceCosts: ResourceCostsMap;
};

// ----------------------------------------------------------------------
// 2. Main Equipment Templates Table
// ----------------------------------------------------------------------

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

        // 🌟 BASE STATS (Flat initial values at Level 0)
        baseStats: jsonb("base_stats")
            .$type<EquipmentStatsMap>()
            .notNull()
            .default({}),

        // 🌟 STAT MILESTONES (Discrete level boosts: e.g. Level 4 -> +2 FP, Level 9 -> +3 FP)
        statMilestones: jsonb("stat_milestones")
            .$type<StatMilestone[]>()
            .notNull()
            .default([]),

        // 🌟 RESOURCE COST TIERS (Level ranges for material consumption)
        upgradeTiers: jsonb("upgrade_tiers")
            .$type<UpgradeTierRequirement[]>()
            .notNull()
            .default([]),

        isAbyssalGear: boolean("is_abyssal_gear").notNull().default(false),
        isCraftable: boolean("is_craftable").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("equipment_templates_code_idx").on(t.code),
        check(
            "equipment_templates_max_upgrade_level_bounds_chk",
            sql`${t.maxUpgradeLevel} between 0 and 10`
        ),
        check(
            "equipment_templates_rarity_bounds_chk",
            sql`${t.rarity} between 1 and 6`
        ),
    ]
);

// ----------------------------------------------------------------------
// 3. Branching Level 10 Evolution Tree
// ----------------------------------------------------------------------

export const equipmentEvolutions = pgTable(
    "equipment_evolutions",
    {
        id: serial("id").primaryKey(),
        // Max level source equipment (e.g., Base Gun Level 10)
        sourceEquipmentTemplateCode: text("source_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
        
        // Upgraded target equipment choices (e.g., Mk2 Type A or Mk2 Type B)
        targetEquipmentTemplateCode: text("target_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

        // 🌟 Evolution Resource Costs (Fuel, Steel, Bauxite, etc.)
        resourceCosts: jsonb("resource_costs")
            .$type<ResourceCostsMap>()
            .notNull()
            .default({}),
    },
    (t) => [
        uniqueIndex("eq_evo_source_target_idx").on(
            t.sourceEquipmentTemplateCode, 
            t.targetEquipmentTemplateCode
        ),
    ]
);

export const equipmentEvolutionFodderCosts = pgTable(
    "equipment_evolution_fodder_costs",
    {
        evolutionId: integer("evolution_id")
            .notNull()
            .references(() => equipmentEvolutions.id, { onDelete: "cascade" }),

        fodderEquipmentTemplateCode: text("fodder_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

        quantity: integer("quantity").notNull().default(1),
    },
    (t) => [
        primaryKey({
            name: "pk_eq_evo_fodder_costs",
            columns: [t.evolutionId, t.fodderEquipmentTemplateCode],
        }),
    ]
);

// ----------------------------------------------------------------------
// 4. Duplicate / Fodder Gear Requirements
// ----------------------------------------------------------------------

export const equipmentTemplateUpgradeFodderCosts = pgTable(
    "equipment_template_upgrade_fodder_costs",
    {
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

        fromLevel: integer("from_level").notNull().default(1),
        toLevel: integer("to_level").notNull().default(10),

        // Specific gear required from inventory (e.g., consuming a duplicate copy)
        fodderEquipmentTemplateCode: text("fodder_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

        quantity: integer("quantity").notNull().default(1),
    },
    (t) => [
        primaryKey({
            name: "pk_eq_upgrade_fodder_costs",
            columns: [t.equipmentTemplateCode, t.fromLevel, t.toLevel, t.fodderEquipmentTemplateCode],
        }),
        foreignKey({
            name: "fk_eq_upgrade_main_code",
            columns: [t.equipmentTemplateCode],
            foreignColumns: [equipmentTemplates.code],
        }).onDelete("cascade"),
        foreignKey({
            name: "fk_eq_upgrade_fodder_code",
            columns: [t.fodderEquipmentTemplateCode],
            foreignColumns: [equipmentTemplates.code],
        }).onDelete("cascade"),
        check(
            "eq_tm_upg_fod_from_lvl_chk",
            sql`${t.fromLevel} between 1 and 10`
        ),
        check(
            "eq_tm_upg_fod_to_lvl_chk",
            sql`${t.toLevel} between 1 and 10`
        ),
        check(
            "eq_tm_upg_fod_range_valid_chk",
            sql`${t.fromLevel} <= ${t.toLevel}`
        ),
        check(
            "eq_tm_upg_fod_qty_positive_chk",
            sql`${t.quantity} > 0`
        ),
    ]
);

// ----------------------------------------------------------------------
// 5. Equipment Recipes Table (Crafting Costs)
// ----------------------------------------------------------------------

export const equipmentRecipes = pgTable(
    "equipment_recipes",
    {
        id: serial("id").primaryKey(),
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .unique()
            .references(() => equipmentTemplates.code, { onDelete: "cascade", onUpdate: "cascade" }),

        costs: jsonb("costs")
            .$type<ResourceCostsMap>()
            .notNull()
            .default({}),
    },
    (t) => [
        index("equipment_recipes_template_code_idx").on(t.equipmentTemplateCode),
    ]
);

// //Rarity: 1-6, where 6 is the rarest. In words that is: common, uncommon, rare, elite, super rare, legendary
// //Code: a unique identifier for the item, e.g. "61cm_quad_torpedo". 
// //This is what you use to reference the item in code, and it should never change once set. The name and description can change, but the code should be stable.

// // equipmentTemplates stores stable item identity and baseline data.
// // Use code as the permanent item key for saves, drops, and recipes.
// // Use behaviorKey for shared mechanic logic (for example, all jets).
// // Use stats and tags tables for optional per-item values instead of many nullable columns.
// export const equipmentTemplates = pgTable(
//     "equipment_templates",
//     {
//         id: serial("id").primaryKey(),
//         code: text("code").notNull().unique(), // e.g., "wpn_dd_127mm_twin_1928_base"
//         name: text("name").notNull(),
//         description: text("description").notNull(),
//         type: equipmentTagEnum("type").notNull(),
//         rarity: integer("rarity").notNull(),
//         behaviorKey: equipmentBehaviorKeyEnum("behavior_key").notNull().default("none"),
//         speed: equipmentSpeedEnum("speed"),
//         range: equipmentRangeEnum("range"),
        
//         serviceYear: integer("service_year").notNull().default(1900),
//         nationality: nationalityEnum("nationality").notNull().default("Unknown"),

//         maxUpgradeLevel: integer("max_upgrade_level").notNull().default(10),
//         statMultiplierPerLevel: real("stat_multiplier_per_level").notNull().default(0),
//         createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),

//         isAbyssalGear: boolean("is_abyssal_gear").notNull().default(false),
//         isCraftable: boolean("is_craftable").notNull().default(false),
//     },
//     (t) => [
//         uniqueIndex("equipment_templates_code_idx").on(t.code),
//         check(
//             "equipment_templates_max_upgrade_level_bounds_chk",
//             sql`${t.maxUpgradeLevel} between 0 and 10`
//         ),
//     ]
// );

// export const equipmentTemplateStats = pgTable(
//     "equipment_template_stats",
//     {
//         equipmentTemplateCode: text("equipment_template_code")
//             .notNull()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
//         statKey: equipmentStatKeyEnum("stat_key").notNull(),
//         statValue: integer("stat_value").notNull(),
//     },
//     (t) => ({
//         pk: primaryKey({ columns: [t.equipmentTemplateCode, t.statKey] }),
//     })
// );

// // Optional stat deltas applied per upgrade level for each template.
// // Insert rows only for levels/stat keys that actually change.
// export const equipmentTemplateUpgradeStats = pgTable(
//     "equipment_template_upgrade_stats",
//     {
//         equipmentTemplateCode: text("equipment_template_code")
//             .notNull()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
//         upgradeLevel: integer("upgrade_level").notNull(),
//         statKey: equipmentStatKeyEnum("stat_key").notNull(),
//         statDelta: integer("stat_delta").notNull(),
//     },
//     (t) => [
//         primaryKey({ columns: [t.equipmentTemplateCode, t.upgradeLevel, t.statKey] }),
//         check(
//             "equipment_template_upgrade_stats_level_bounds_chk",
//             sql`${t.upgradeLevel} between 0 and 10`
//         ),
//     ]
// );

// export const equipmentTemplateUpgradeCosts = pgTable(
//     "equipment_template_upgrade_costs",
//     {
//         equipmentTemplateCode: text("equipment_template_code")
//             .notNull()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
//         upgradeLevel: integer("upgrade_level").notNull(),
//         resourceType: ResourceTypes("resource_type").notNull(),
//         amount: integer("amount").notNull(),
//     },
//     (t) => ({
//         pk: primaryKey({ columns: [t.equipmentTemplateCode, t.upgradeLevel, t.resourceType] }),
//         upgradeLevelBounds: check(
//             "equipment_template_upgrade_costs_level_bounds_chk",
//             sql`${t.upgradeLevel} between 0 and 10`
//         ),
//         amountPositive: check(
//             "equipment_template_upgrade_costs_amount_positive_chk",
//             sql`${t.amount} > 0`
//         ),
//     })
// );

// export const equipmentEvolutions = pgTable(
//     "equipment_evolutions",
//     {
//         // The equipment being upgraded/sacrificed at max level (e.g., base gun)
//         sourceEquipmentTemplateCode: text("source_equipment_template_code")
//             .notNull()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

//         // The next model being generated (e.g., Mk2 version)
//         targetEquipmentTemplateCode: text("target_equipment_template_code")
//             .notNull()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
//     },
//     (t) => ({
//         pk: primaryKey({ columns: [t.sourceEquipmentTemplateCode, t.targetEquipmentTemplateCode] }),
//     })
// );

// // 🌟 NEW STRUCTURE: Fodder / Duplicate Gear Upgrade Cost tracking
// export const equipmentTemplateUpgradeFodderCosts = pgTable(
//     "equipment_template_upgrade_fodder_costs",
//     {
//         equipmentTemplateCode: text("equipment_template_code")
//             .notNull()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
//         upgradeLevel: integer("upgrade_level").notNull(),
        
//         // The specific item required to be spent from player inventory (e.g., a duplicate base gun)
//         fodderEquipmentTemplateCode: text("fodder_equipment_template_code")
//             .notNull()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
//         quantity: integer("quantity").notNull().default(1),
//     },
//     (t) => [
//         primaryKey({name: "pk_eq_upgrade_fodder_costs",
//              columns: [t.equipmentTemplateCode, t.upgradeLevel, t.fodderEquipmentTemplateCode] }),
//         // 🛠️ Explicitly name the first foreign key
//         foreignKey({
//             name: "fk_eq_upgrade_main_code",
//             columns: [t.equipmentTemplateCode],
//             foreignColumns: [equipmentTemplates.code]
//         }).onDelete("cascade"),

//         // 🛠️ Explicitly name the second foreign key differently
//         foreignKey({
//             name: "fk_eq_upgrade_fodder_code",
//             columns: [t.fodderEquipmentTemplateCode],
//             foreignColumns: [equipmentTemplates.code]
//         }).onDelete("cascade"),
        
//         check(
//             "eq_tm_upg_fod_lvl_bds_chk",
//             sql`${t.upgradeLevel} between 1 and 10`
//         ),
//         check(
//             "eq_tm_upg_fod_qty_positive_chk",
//             sql`${t.quantity} > 0`
//         ),
//     ]
// );


// // STATIC RECIPES TABLE
// // Holds the fixed material price to craft a specific weapon template.
// // Only templates with `isCraftable: true` will look up rows here.
// export const equipmentRecipes = pgTable(
//     "equipment_recipes",
//     {
//         id: serial("id").primaryKey(),

//         // 🌟 2. Move away from templateID and point to the string code
//         equipmentTemplateCode: text("equipment_template_code")
//             .notNull()
//             .unique()
//             .references(() => equipmentTemplates.code, { onDelete: "cascade", onUpdate: "cascade" }),
            
//         fuel: integer("fuel").notNull().default(0),
//         ammo: integer("ammo").notNull().default(0),
//         steel: integer("steel").notNull().default(0),
//         bauxite: integer("bauxite").notNull().default(0),
//         rareEarths: integer("rareearths").notNull().default(0)
//     },
//     (t) => [
//         index("equipment_recipes_template_code_idx").on(t.equipmentTemplateCode),
//         // Optional database checks to ensure costs are never negative
//         check("recipes_fuel_positive_chk", sql`${t.fuel} >= 0`),
//         check("recipes_ammo_positive_chk", sql`${t.ammo} >= 0`),
//         check("recipes_steel_positive_chk", sql`${t.steel} >= 0`),
//         check("recipes_bauxite_positive_chk", sql`${t.bauxite} >= 0`),
//         check("recipes_rareEarths_positive_chk", sql`${t.rareEarths} >= 0`),
//     ]
// );