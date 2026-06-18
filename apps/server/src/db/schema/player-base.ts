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
// 4) active_fleet_cap: raises number of active player fleets from base 4 to 10.
// 5) active_dockyards: raises number of active dockyards from default 1 to 10. 3 can be obtained from quests, but can be skipped for just upgrades.
// export const baseUpgradeCategoryEnum = pgEnum("base_upgrade_category", [
//     "account_cap",
//     "active_dockyards",
//     "active_fleet_cap",
//     "passive_regen",
//     "resource_cap",
//     'expedition-rerun-duration'
// ]);

export const facilityTypeEnum = pgEnum("facility_type", [
    "armoury",        // Controls equipment storage capacity
    "dockyard",       // Controls shipgirl repair/healing slots
    "hq",             // Controls active fleet capacity, shipgirl limits
    "refinery",       // Controls passive resource regeneration
    "warehouse",      // Controls resource caps
    "dispatch_hub",      // Controls expedition auto-rerun duration limits (NEW)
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
// // - account_cap: accountCapType is set.
// export const baseUpgradeTemplates = pgTable(
//     "base_upgrade_templates",
//     {
//         id: serial("id").primaryKey(),
//         code: text("code").notNull(),
//         category: baseUpgradeCategoryEnum("category").notNull(),
//         level: integer("level").notNull(),
//         resourceType: resourceTypes("resource_type"),
//         accountCapType: accountCapTypeEnum("account_cap_type"),
//         increaseAmount: integer("increase_amount").notNull(),
//         createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
//     },
//     (t) => ({
//         codeUnique: uniqueIndex("base_upgrade_templates_code_unique_idx").on(t.code),
//         categoryLevelResourceUnique: uniqueIndex("base_upgrade_templates_category_level_resource_unique_idx").on(
//             t.category,
//             t.level,
//             t.resourceType
//         ),
//         categoryLevelAccountCapUnique: uniqueIndex("base_upgrade_templates_category_level_account_cap_unique_idx").on(
//             t.category,
//             t.level,
//             t.accountCapType
//         ),
//         levelPositive: check("base_upgrade_templates_level_positive_chk", sql`${t.level} > 0`),
//         increasePositive: check("base_upgrade_templates_increase_positive_chk", sql`${t.increaseAmount} > 0`),
//         categoryTargetShape: check(
//             "base_upgrade_templates_category_target_shape_chk",
//             sql`(
//                 (${t.category} in ('resource_cap', 'passive_regen') and ${t.resourceType} is not null and ${t.accountCapType} is null)
//                 or
//                 (${t.category} = 'account_cap' and ${t.resourceType} is null and ${t.accountCapType} is not null)
//                 or
//                 (${t.category} = 'active_fleet_cap' and ${t.resourceType} is null and ${t.accountCapType} is null) -- Add this line!
//             )`
//         ),
//     })
// );

// Resource costs for each template step.
// One upgrade step can have many cost rows (any resource combination).
// Example: fuel + steel + bauxite + premium_material for the same template.
// This supports both normal resource costs and premium-resource costs.
// export const baseUpgradeTemplateCosts = pgTable(
//     "base_upgrade_template_costs",
//     {
//         baseUpgradeTemplateId: integer("base_upgrade_template_id")
//             .notNull()
//             .references(() => baseUpgradeTemplates.id, { onDelete: "cascade" }),
//         resourceType: resourceTypes("resource_type").notNull(),
//         amount: integer("amount").notNull(),
//     },
//     (t) => ({
//         pk: primaryKey({ columns: [t.baseUpgradeTemplateId, t.resourceType] }),
//         amountPositive: check("base_upgrade_template_costs_amount_positive_chk", sql`${t.amount} > 0`),
//     })
// );

// Player storage cap levels
// export const playerWarehouseUpgrades = pgTable(
//     "player_warehouse_upgrades",
//     {
//         id: serial("id").primaryKey(),
//         userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
//         resourceType: resourceTypes("resource_type").notNull(),
//         level: integer("level").notNull().default(1),
//         // capAmount: integer("cap_amount").notNull(),
//         updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
//     },
//     (t) => ({
//         userResourceUnique: uniqueIndex("player_warehouse_upgrades_user_resource_unique_idx").on(t.userId, t.resourceType),
//         levelPositive: check("player_warehouse_upgrades_level_positive_chk", sql`${t.level} > 0`),
//         // capPositive: check("player_warehouse_upgrades_cap_positive_chk", sql`${t.capAmount} > 0`),
//     })
// );

// Player passive regen levels
// export const playerPassiveRegen = pgTable(
//     "player_passive_regen",
//     {
//         id: serial("id").primaryKey(),
//         userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
//         resourceType: resourceTypes("resource_type").notNull(),
//         level: integer("level").notNull().default(1),
//         // regenPerHour: integer("regen_per_hour").notNull(),
//         updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
//     },
//     (t) => ({
//         userResourceUnique: uniqueIndex("player_passive_regen_user_resource_unique_idx").on(t.userId, t.resourceType),
//         levelPositive: check("player_passive_regen_level_positive_chk", sql`${t.level} > 0`),
//         // regenNonNegative: check("player_passive_regen_non_negative_chk", sql`${t.regenPerHour} >= 0`),
//     })
// );

export const playerBaseFacilities = pgTable(
    "player_base_facilities",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        facilityType: facilityTypeEnum("facility_type").notNull(),
        level: integer("level").notNull().default(1),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("player_facility_user_type_unique_idx").on(t.userId, t.facilityType),
        check("player_base_facilities_level_non_negative_chk", sql`${t.level} >= 0`),
    ]
);

export const facilityUpgradeTemplates = pgTable(
    "facility_upgrade_templates",
    {
        id: serial("id").primaryKey(),
        facilityType: facilityTypeEnum("facility_type").notNull(),
        toLevel: integer("to_level").notNull(), // The level achieved upon completing this upgrade step
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        typeLevelUnique: uniqueIndex("facility_upgrade_template_type_level_unique_idx").on(t.facilityType, t.toLevel),
        toLevelPositive: check("facility_upgrade_templates_to_level_positive_chk", sql`${t.toLevel} > 0`),
    })
);

// Resource costs for each facility upgrade step.
export const facilityUpgradeCosts = pgTable(
    "facility_upgrade_costs",
    {
        facilityUpgradeTemplateId: integer("facility_upgrade_template_id")
            .notNull()
            .references(() => facilityUpgradeTemplates.id, { onDelete: "cascade" }),
        resourceType: resourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.facilityUpgradeTemplateId, t.resourceType] }),
        amountPositive: check("facility_upgrade_costs_amount_positive_chk", sql`${t.amount} > 0`),
    })
);



// Player global inventory caps (premium-friendly progression target).
export const playerAccountCaps = pgTable(
    "player_account_caps",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        shipgirlCapAmount: integer("shipgirl_cap_amount").notNull().default(100),
        equipmentCapAmount: integer("equipment_cap_amount").notNull().default(400),

        // Active Fleets Split
        activeFleetBaseCapacity: integer("active_fleet_base_capacity").notNull().default(1),  // From HQ Level
        activeFleetBonusCapacity: integer("active_fleet_bonus_capacity").notNull().default(0), // From Quests/Items

        // Dockyard Slots Split
        dockyardRepairBaseSlots: integer("dockyard_repair_base_slots").notNull().default(1),   // From Dockyard Level
        dockyardRepairBonusSlots: integer("dockyard_repair_bonus_slots").notNull().default(0),  // From Quests/Items

        // Expedition Auto-Rerun Duration Split (In Hours)
        expeditionAutoRerunBaseHours: integer("expedition_auto_rerun_base_hours").notNull().default(0),  // 0 means locked, scales up to 72 based on comms_hub level
        
        fleetPresetCapacity: integer("fleet_preset_capacity").notNull().default(1),

        shipEquipmentPresetCapacity: integer("ship_equipment_preset_capacity").notNull().default(2),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userUnique: uniqueIndex("player_account_caps_user_unique_idx").on(t.userId),
        shipgirlCapPositive: check("player_account_caps_shipgirl_cap_positive_chk", sql`${t.shipgirlCapAmount} > 0`),
        equipmentCapPositive: check("player_account_caps_equipment_cap_positive_chk", sql`${t.equipmentCapAmount} > 0`),
        
        // Active Fleet Constraints
        activeFleetBaseBounds: check(
            "player_account_caps_active_fleet_base_bounds_chk", 
            sql`${t.activeFleetBaseCapacity} between 1 and 10` // The facility can always hit max level
        ),
        activeFleetBonusNonNegative: check(
            "player_account_caps_active_fleet_bonus_non_negative_chk", 
            sql`${t.activeFleetBonusCapacity} >= 0`
        ),

        // Dockyard Slots Constraints
        dockyardRepairBaseBounds: check(
            "player_account_caps_dockyard_repair_base_bounds_chk", 
            sql`${t.dockyardRepairBaseSlots} between 1 and 10` // The facility can always hit max level
        ),
        dockyardRepairBonusNonNegative: check(
            "player_account_caps_dockyard_repair_bonus_non_negative_chk", 
            sql`${t.dockyardRepairBonusSlots} >= 0`
        ),


        fleetPresetCapacityPositive: check("player_account_caps_fleet_preset_capacity_positive_chk", sql`${t.fleetPresetCapacity} > 0`),
        shipEquipmentPresetCapacityPositive: check("player_account_caps_ship_equipment_preset_capacity_positive_chk", sql`${t.shipEquipmentPresetCapacity} > 0`),
    })
);