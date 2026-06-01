import {
    check,
    index,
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
import { users } from "./users";

// Upgrade categories map to your base-building features:
// 1) resource_cap: raises storage cap for a specific resource.
// 2) passive_regen: raises passive generation rate for a specific resource.
// 3) account_cap: raises player roster/inventory limits (shipgirl and equipment cap).
export const baseUpgradeCategoryEnum = pgEnum("base_upgrade_category", [
    "resource_cap",
    "passive_regen",
    "account_cap",
]);

// Only used when category = account_cap.
export const accountCapTypeEnum = pgEnum("account_cap_type", [
    "shipgirl",
    "equipment",
]);

export const playerBase = pgTable(
    "player_base",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        level: integer("level").notNull().default(1),
        experience: integer("experience").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("player_base_user_idx").on(t.userId),
        uniqueIndex("player_base_user_unique_idx").on(t.userId),
        check("player_base_level_positive_chk", sql`${t.level} > 0`),
        check("player_base_experience_non_negative_chk", sql`${t.experience} >= 0`),
    ]
);

// Static template for each upgrade level/step.
// Store one target field depending on category:
// - resource_cap/passive_regen: resourceType is set.
// - account_cap: accountCapType is set.
export const baseUpgradeTemplates = pgTable(
    "base_upgrade_templates",
    {
        id: serial("id").primaryKey(),
        code: text("code").notNull(),
        category: baseUpgradeCategoryEnum("category").notNull(),
        level: integer("level").notNull(),
        resourceType: resourceTypes("resource_type"),
        accountCapType: accountCapTypeEnum("account_cap_type"),
        increaseAmount: integer("increase_amount").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        codeUnique: uniqueIndex("base_upgrade_templates_code_unique_idx").on(t.code),
        categoryLevelResourceUnique: uniqueIndex("base_upgrade_templates_category_level_resource_unique_idx").on(
            t.category,
            t.level,
            t.resourceType
        ),
        categoryLevelAccountCapUnique: uniqueIndex("base_upgrade_templates_category_level_account_cap_unique_idx").on(
            t.category,
            t.level,
            t.accountCapType
        ),
        levelPositive: check("base_upgrade_templates_level_positive_chk", sql`${t.level} > 0`),
        increasePositive: check("base_upgrade_templates_increase_positive_chk", sql`${t.increaseAmount} > 0`),
        categoryTargetShape: check(
            "base_upgrade_templates_category_target_shape_chk",
            sql`(
                (${t.category} in ('resource_cap', 'passive_regen') and ${t.resourceType} is not null and ${t.accountCapType} is null)
                or
                (${t.category} = 'account_cap' and ${t.resourceType} is null and ${t.accountCapType} is not null)
            )`
        ),
    })
);

// Resource costs for each template step.
// One upgrade step can have many cost rows (any resource combination).
// Example: fuel + steel + bauxite + premium_material for the same template.
// This supports both normal resource costs and premium-resource costs.
export const baseUpgradeTemplateCosts = pgTable(
    "base_upgrade_template_costs",
    {
        baseUpgradeTemplateId: integer("base_upgrade_template_id")
            .notNull()
            .references(() => baseUpgradeTemplates.id, { onDelete: "cascade" }),
        resourceType: resourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.baseUpgradeTemplateId, t.resourceType] }),
        amountPositive: check("base_upgrade_template_costs_amount_positive_chk", sql`${t.amount} > 0`),
    })
);

// Player storage cap levels and final cap values for each resource.
export const playerResourceCaps = pgTable(
    "player_resource_caps",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        resourceType: resourceTypes("resource_type").notNull(),
        level: integer("level").notNull().default(1),
        capAmount: integer("cap_amount").notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userResourceUnique: uniqueIndex("player_resource_caps_user_resource_unique_idx").on(t.userId, t.resourceType),
        levelPositive: check("player_resource_caps_level_positive_chk", sql`${t.level} > 0`),
        capPositive: check("player_resource_caps_cap_positive_chk", sql`${t.capAmount} > 0`),
    })
);

// Player passive regen levels and current regen values (per hour).
export const playerPassiveRegen = pgTable(
    "player_passive_regen",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        resourceType: resourceTypes("resource_type").notNull(),
        level: integer("level").notNull().default(1),
        regenPerHour: integer("regen_per_hour").notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userResourceUnique: uniqueIndex("player_passive_regen_user_resource_unique_idx").on(t.userId, t.resourceType),
        levelPositive: check("player_passive_regen_level_positive_chk", sql`${t.level} > 0`),
        regenNonNegative: check("player_passive_regen_non_negative_chk", sql`${t.regenPerHour} >= 0`),
    })
);

// Player global inventory caps (premium-friendly progression target).
export const playerAccountCaps = pgTable(
    "player_account_caps",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        shipgirlCapLevel: integer("shipgirl_cap_level").notNull().default(1),
        shipgirlCapAmount: integer("shipgirl_cap_amount").notNull().default(50),
        equipmentCapLevel: integer("equipment_cap_level").notNull().default(1),
        equipmentCapAmount: integer("equipment_cap_amount").notNull(),
        fleetPresetCapacity: integer("fleet_preset_capacity").notNull().default(10),
        shipEquipmentPresetCapacity: integer("ship_equipment_preset_capacity").notNull().default(20),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userUnique: uniqueIndex("player_account_caps_user_unique_idx").on(t.userId),
        shipgirlLevelPositive: check("player_account_caps_shipgirl_level_positive_chk", sql`${t.shipgirlCapLevel} > 0`),
        equipmentLevelPositive: check("player_account_caps_equipment_level_positive_chk", sql`${t.equipmentCapLevel} > 0`),
        shipgirlCapPositive: check("player_account_caps_shipgirl_cap_positive_chk", sql`${t.shipgirlCapAmount} > 0`),
        equipmentCapPositive: check("player_account_caps_equipment_cap_positive_chk", sql`${t.equipmentCapAmount} > 0`),
        fleetPresetCapacityPositive: check("player_account_caps_fleet_preset_capacity_positive_chk", sql`${t.fleetPresetCapacity} > 0`),
        shipEquipmentPresetCapacityPositive: check("player_account_caps_ship_equipment_preset_capacity_positive_chk", sql`${t.shipEquipmentPresetCapacity} > 0`),
    })
);