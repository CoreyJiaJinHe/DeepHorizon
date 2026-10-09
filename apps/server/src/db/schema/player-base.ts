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
    unique,
    bigint
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";

import {facilityTypeEnum, allResourceTypes as ResourceTypes} from './enums'

// export const facilityTypeEnum = pgEnum("facility_type", [
//     "armoury",        // Controls equipment storage capacity
//     "dockyard",       // Controls shipgirl repair/healing slots
//     "hq",             // Controls active fleet capacity, shipgirl limits
//     "refinery",       // Controls passive resource regeneration
//     "rare_earth_refinery", //Controls passive rare earth resource regeneration.
//     //Gatekeeper facility for the modern era
//     "warehouse",      // Controls resource caps
//     "dispatch_hub",      // Controls expedition auto-rerun duration limits (NEW)
//     "shipyard",
// ]);

export const exerciseTypeEnum = pgEnum("exercise_types",[
    "human_challenging",    //Within 10-20 levels of player account
    "human_random",         //Any available player-fleet
    "balanced",             //Balanced 10-20 levels within player account, with 2-3 human-ai fleets
    "AI_only_balanced",     //Randomly generated AI fleets only within 10-20 levels.
    "AI_only_random"        //Randomly generated AI fleets with levels random.
])

// // Only used when category = account_cap.
// export const accountCapTypeEnum = pgEnum("account_cap_type", [
//     "shipgirl",
//     "equipment",
// ]);

export const playerProfiles = pgTable(
    "player_profiles",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        level: integer("level").notNull().default(1),
        experience: integer("experience").notNull().default(0),
        totalExperience: integer("total_experience").notNull().default(0),
        nextShipId: integer("current_ship_id").notNull().default(0),
        exerciseSetting: exerciseTypeEnum("exercise_setting").default("balanced"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("player_profile_user_idx").on(t.userId),
        uniqueIndex("player_profile_user_unique_idx").on(t.userId),
        check("player_profile_level_positive_chk", sql`${t.level} > 0`),
        check("player_profile_experience_non_negative_chk", sql`${t.experience} >= 0`),
    ]
);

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
        unique("player_facility_user_type_unique").on(t.userId, t.facilityType),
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
        resourceType: ResourceTypes("resource_type").notNull(),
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

        shipyardBuildBaseSlots: integer("shipyard_build_base_slots").notNull().default(1), 
        shipyardBuildBonusSlots: integer("shipyard_build_bonus_slots").notNull().default(0),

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

        // Shipyard Slots Constraints
        shipyardRepairBaseBounds: check(
            "player_account_caps_shipyard_build_base_bounds_chk", 
            sql`${t.shipyardBuildBaseSlots} between 1 and 10` // The facility can always hit max level
        ),
        shipyardRepairBonusNonNegative: check(
            "player_account_caps_dockyard_build_bonus_non_negative_chk", 
            sql`${t.shipyardBuildBonusSlots} >= 0`
        ),

        fleetPresetCapacityPositive: check("player_account_caps_fleet_preset_capacity_positive_chk", sql`${t.fleetPresetCapacity} > 0`),
        shipEquipmentPresetCapacityPositive: check("player_account_caps_ship_equipment_preset_capacity_positive_chk", sql`${t.shipEquipmentPresetCapacity} > 0`),
    })
);

export const playerLevelExpThresholds=pgTable(
    "player_level_exp_thresholds",
    {
        level: integer("level").primaryKey(),
        requiredExpToNext: bigint("required_exp_to_next", { mode: "bigint" }).notNull().default(sql`0`),
        totalExpToReach: bigint("total_exp_to_reach", { mode: "bigint" }).notNull().default(sql`0`),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    }
)