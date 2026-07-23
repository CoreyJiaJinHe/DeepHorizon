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
export type ResourceCostRequirement = {
    resourceType: ResourceTypeKey;
    amount: number;
};

/** Resource cost tiers spanning level bands (e.g., levels 1 to 5 cost X per level) */
export type UpgradeTierRequirement = {
    fromLevel: number;
    toLevel: number;
    resourceCosts: ResourceCostRequirement[];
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
        // Max level source equipment (e.g., Base Gun Level 10)
        sourceEquipmentTemplateCode: text("source_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

        // Upgraded target equipment choices (e.g., Mk2 Type A or Mk2 Type B)
        targetEquipmentTemplateCode: text("target_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
    },
    (t) => [
        primaryKey({
            name: "pk_equipment_evolutions",
            columns: [t.sourceEquipmentTemplateCode, t.targetEquipmentTemplateCode],
        }),
        foreignKey({
            name: "fk_eq_evo_source",
            columns: [t.sourceEquipmentTemplateCode],
            foreignColumns: [equipmentTemplates.code],
        }).onDelete("cascade"),
        foreignKey({
            name: "fk_eq_evo_target",
            columns: [t.targetEquipmentTemplateCode],
            foreignColumns: [equipmentTemplates.code],
        }).onDelete("cascade"),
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

        upgradeLevel: integer("upgrade_level").notNull(),

        // Specific gear required from inventory (e.g., consuming a duplicate copy)
        fodderEquipmentTemplateCode: text("fodder_equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),

        quantity: integer("quantity").notNull().default(1),
    },
    (t) => [
        primaryKey({
            name: "pk_eq_upgrade_fodder_costs",
            columns: [t.equipmentTemplateCode, t.upgradeLevel, t.fodderEquipmentTemplateCode],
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
            "eq_tm_upg_fod_lvl_bds_chk",
            sql`${t.upgradeLevel} between 1 and 10`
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
            .$type<ResourceCostRequirement[]>()
            .notNull()
            .default([]),
    },
    (t) => [
        index("equipment_recipes_template_code_idx").on(t.equipmentTemplateCode),
    ]
);