import {
    boolean,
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
import { fleets } from "./fleets";
import { allResourceTypes as ResourceTypes } from "./enums";
import { users } from "./users";
import {shipTypeEnum, equipmentTagEnum, shipStatEnum as expeditionStatKeyEnum } from './enums'
import { worldTemplates } from "./world";


export const expeditionRunStatusEnum = pgEnum("expedition_run_status", [
    "running",
    "completed",
    "claimed",
    "cancelled",
]);

// Template rows define expedition identity and base timing/cost rules.
// reward rows store all possible reward resource outputs for an expedition.
// modifier rows let equipment conditions (for example auxiliary gear count)
// increase reward payouts in a data-driven way.
export const expeditionTemplates = pgTable(
    "expedition_templates",
    {
        id: serial("id").primaryKey(),
        worldId: integer("world_id").default(1), //This does not need to reference worldTemplates. This is more flavor text.
        code: text("code").notNull(),
        name: text("name").notNull(),
        description: text("description").notNull(),
        durationMinutes: integer("duration_minutes").notNull(),
        minFleetSize: integer("min_fleet_size").notNull().default(1),
        maxFleetSize: integer("max_fleet_size").notNull().default(6),
        fuelCost: integer("fuel_cost").notNull().default(0),
        ammoCost: integer("ammo_cost").notNull().default(0),
        isSpecial: boolean("is_special").notNull().default(false),
        baseShipExp: integer("base_ship_exp").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        codeUnique: uniqueIndex("expedition_templates_code_idx").on(t.code),
        durationPositive: check("expedition_templates_duration_positive_chk", sql`${t.durationMinutes} > 0`),
        minFleetSizeBounds: check("expedition_templates_min_fleet_size_bounds_chk", sql`${t.minFleetSize} between 1 and 6`),
        maxFleetSizeBounds: check("expedition_templates_max_fleet_size_bounds_chk", sql`${t.maxFleetSize} between 1 and 6`),
        fleetSizeOrder: check("expedition_templates_fleet_size_order_chk", sql`${t.minFleetSize} <= ${t.maxFleetSize}`),
        fuelCostNonNegative: check("expedition_templates_fuel_cost_non_negative_chk", sql`${t.fuelCost} >= 0`),
        ammoCostNonNegative: check("expedition_templates_ammo_cost_non_negative_chk", sql`${t.ammoCost} >= 0`),
    })
);

export const expeditionRewards = pgTable(
    "expedition_rewards",
    {
        expeditionTemplateId: integer("expedition_template_id")
            .notNull()
            .references(() => expeditionTemplates.id, { onDelete: "cascade" }),
        resourceType: ResourceTypes("resource_type").notNull(),
        baseAmount: integer("base_amount").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.expeditionTemplateId, t.resourceType] }),
        amountPositive: check("expedition_rewards_amount_positive_chk", sql`${t.baseAmount} > 0`),
    })
);

// Composition requirements by ship type.
export const expeditionShipTypeRequirements = pgTable(
    "expedition_ship_type_requirements",
    {
        expeditionTemplateId: integer("expedition_template_id")
            .notNull()
            .references(() => expeditionTemplates.id, { onDelete: "cascade" }),
        shipType: shipTypeEnum("ship_type").notNull(),
        minimumCount: integer("minimum_count").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.expeditionTemplateId, t.shipType] }),
        minimumCountPositive: check(
            "expedition_ship_type_requirements_minimum_count_positive_chk",
            sql`${t.minimumCount} > 0`
        ),
    })
);

// Fleet-total stat requirements.
export const expeditionStatRequirements = pgTable(
    "expedition_stat_requirements",
    {
        expeditionTemplateId: integer("expedition_template_id")
            .notNull()
            .references(() => expeditionTemplates.id, { onDelete: "cascade" }),
        statKey: expeditionStatKeyEnum("stat_key").notNull(),
        minimumValue: integer("minimum_value").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.expeditionTemplateId, t.statKey] }),
        minimumValuePositive: check(
            "expedition_stat_requirements_minimum_value_positive_chk",
            sql`${t.minimumValue} > 0`
        ),
    })
);

// Equipment requirements (for example: at least N auxiliary items in fleet loadout).
export const expeditionEquipmentRequirements = pgTable(
    "expedition_equipment_requirements",
    {
        expeditionTemplateId: integer("expedition_template_id")
            .notNull()
            .references(() => expeditionTemplates.id, { onDelete: "cascade" }),
        equipmentTag: equipmentTagEnum("equipment_tag").notNull(),
        minimumCount: integer("minimum_count").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.expeditionTemplateId, t.equipmentTag] }),
        minimumCountPositive: check(
            "expedition_equipment_requirements_minimum_count_positive_chk",
            sql`${t.minimumCount} > 0`
        ),
    })
);

// Reward modifiers can boost payouts when equipment conditions are met.
// bonusPercentBps uses basis points: 100 = 1%, 500 = 5%, 1000 = 10%.
// resourceType null means apply to all reward resource rows.
export const expeditionRewardModifiers = pgTable(
    "expedition_reward_modifiers",
    {
        id: serial("id").primaryKey(),
        expeditionTemplateId: integer("expedition_template_id")
            .notNull()
            .references(() => expeditionTemplates.id, { onDelete: "cascade" }),
        triggerEquipmentTag: equipmentTagEnum("trigger_equipment_tag").notNull(),
        minimumTagCount: integer("minimum_tag_count").notNull(),
        resourceType: ResourceTypes("resource_type"),
        bonusPercentBps: integer("bonus_percent_bps").notNull(),
        maxBonusPercentBps: integer("max_bonus_percent_bps"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        modifierUnique: uniqueIndex("expedition_reward_modifiers_composite_uq_idx").on(
            t.expeditionTemplateId,
            t.triggerEquipmentTag,
            t.resourceType),

        minimumTagCountPositive: check(
            "expedition_reward_modifiers_minimum_tag_count_positive_chk",
            sql`${t.minimumTagCount} > 0`
        ),
        bonusPercentBpsNonNegative: check(
            "expedition_reward_modifiers_bonus_percent_bps_non_negative_chk",
            sql`${t.bonusPercentBps} >= 0`
        ),
        maxBonusPercentBpsNonNegative: check(
            "expedition_reward_modifiers_max_bonus_percent_bps_non_negative_chk",
            sql`${t.maxBonusPercentBps} is null or ${t.maxBonusPercentBps} >= 0`
        ),
        maxAtLeastBase: check(
            "expedition_reward_modifiers_max_at_least_base_chk",
            sql`${t.maxBonusPercentBps} is null or ${t.maxBonusPercentBps} >= ${t.bonusPercentBps}`
        ),
    })
);

// Runtime expedition runs (start, completion, claim lifecycle).
export const playerExpeditionRuns = pgTable(
    "player_expedition_runs",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        fleetId: integer("fleet_id").notNull().references(() => fleets.id, { onDelete: "restrict" }),
        expeditionTemplateId: integer("expedition_template_id")
            .notNull()
            .references(() => expeditionTemplates.id, { onDelete: "restrict" }),
        status: expeditionRunStatusEnum("status").notNull().default("running"),
        fuelCostSnapshot: integer("fuel_cost_snapshot").notNull().default(0),
        ammoCostSnapshot: integer("ammo_cost_snapshot").notNull().default(0),
        rewardBonusSnapshotBps: integer("reward_bonus_snapshot_bps").notNull().default(0),
        startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
        endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
        completedAt: timestamp("completed_at", { withTimezone: true }),
        claimedAt: timestamp("claimed_at", { withTimezone: true }),
        claimIdempotencyKey: text("claim_idempotency_key"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userIdx: index("player_expedition_runs_user_idx").on(t.userId),
        fleetBusyUnique: uniqueIndex("player_expedition_runs_fleet_busy_uq_idx")
        .on(t.fleetId)
        .where(sql`status = 'running'`),    
        statusIdx: index("player_expedition_runs_status_idx").on(t.status),
        claimKeyUnique: uniqueIndex("player_expedition_runs_claim_key_uq_idx")
            .on(t.claimIdempotencyKey)
            .where(sql`claim_idempotency_key IS NOT NULL`),
        fuelCostSnapshotNonNegative: check(
            "player_expedition_runs_fuel_cost_snapshot_non_negative_chk",
            sql`${t.fuelCostSnapshot} >= 0`
        ),
        ammoCostSnapshotNonNegative: check(
            "player_expedition_runs_ammo_cost_snapshot_non_negative_chk",
            sql`${t.ammoCostSnapshot} >= 0`
        ),
        rewardBonusSnapshotBpsNonNegative: check(
            "player_expedition_runs_reward_bonus_snapshot_bps_non_negative_chk",
            sql`${t.rewardBonusSnapshotBps} >= 0`
        ),
        endsAfterStart: check(
            "player_expedition_runs_ends_after_start_chk",
            sql`${t.endsAt} > ${t.startedAt}`
        ),
    })
);

// Settled reward rows for each completed claim.
export const playerExpeditionRunRewards = pgTable(
    "player_expedition_run_rewards",
    {
        playerExpeditionRunId: integer("player_expedition_run_id")
            .notNull()
            .references(() => playerExpeditionRuns.id, { onDelete: "cascade" }),
        resourceType: ResourceTypes("resource_type").notNull(),
        baseAmount: integer("base_amount").notNull(),
        bonusAmount: integer("bonus_amount").notNull().default(0),
        totalAmount: integer("total_amount").notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.playerExpeditionRunId, t.resourceType] }),
        baseAmountPositive: check("player_expedition_run_rewards_base_amount_positive_chk", sql`${t.baseAmount} > 0`),
        bonusAmountNonNegative: check(
            "player_expedition_run_rewards_bonus_amount_non_negative_chk",
            sql`${t.bonusAmount} >= 0`
        ),
        totalAmountPositive: check("player_expedition_run_rewards_total_amount_positive_chk", sql`${t.totalAmount} > 0`),
        totalFormulaFloor: check(
            "player_expedition_run_rewards_total_formula_floor_chk",
            sql`${t.totalAmount} >= ${t.baseAmount} + ${t.bonusAmount}`
        ),
    })
);
export const expeditionPrerequisites = pgTable(
    "expedition_prerequisites",
    {
        id: serial("id").primaryKey(),
        expeditionTemplateId: integer("expedition_template_id")
            .notNull()
            .references(() => expeditionTemplates.id, { onDelete: "cascade" }),
        // Can require a preceding expedition...
        requiredExpeditionTemplateId: integer("required_expedition_template_id")
            .references(() => expeditionTemplates.id, { onDelete: "cascade" }),
        // ...or require a world to be unlocked
        requiredWorldTemplateId: integer("required_world_template_id")
            .references(() => worldTemplates.id, { onDelete: "cascade" }),
        // How many times the prerequisite must be cleared (default 1)
        requiredClears: integer("required_clears").notNull().default(1),
    },
    (t) => ({
        expeditionRefIdx: index("exp_prereq_target_idx").on(t.expeditionTemplateId),
    })
);

export const playerExpeditionProgression = pgTable(
    "player_expedition_progression",
    {
        userId: integer("user_id").notNull(),
        expeditionTemplateId: integer("expedition_template_id").notNull(),
        clearCount: integer("clear_count").notNull().default(0),
        isUnlocked: boolean("is_unlocked").notNull().default(false),
        // For special expeditions: tracks the "YYYY-MM" string of the last clear
        lastClearedMonth: text("last_cleared_month"), 
    },
    (t) => ({
        pk: primaryKey({ columns: [t.userId, t.expeditionTemplateId] }),
    })
);