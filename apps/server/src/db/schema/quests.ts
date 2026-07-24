import { sql } from "drizzle-orm";
import {
    boolean,
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    serial,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";

import { equipmentTemplates } from "./equipment";
import { allResourceTypes } from "./enums";
import { shipTemplates } from "./ships";

// Quest cadence determines reset/assignment behavior.
// one_time quests are lifetime quests with no recurring cadence window.
export const questCadenceTypeEnum = pgEnum("quest_cadence_type", [
    "daily",
    "weekly",
    "monthly",
    "yearly",
    "one_time",
]);

export const questObjectiveTypeEnum = pgEnum("quest_objective_type", [
    "kill_count",
    "stage_enter",
    "stage_clear",
    "stage_clear_min_grade",
]);

export const clearGradeEnum = pgEnum("clear_grade", [
    "SS",
    "S",
    "A",
    "B",
    "C",
    "D",
    "F",
]);

export const questRewardTypeEnum = pgEnum("quest_reward_type", [
    "resource",
    "equipment",
    "ship",
]);

// Immutable quest metadata and chain ordering.
// Chain rows are optional; when present, chain_step must be >= 1.
export const questDefinitions = pgTable(
    "quest_definitions",
    {
        id: serial("id").primaryKey(),
        code: text("code").notNull(),
        name: text("name").notNull(),
        description: text("description").notNull(),
        cadenceType: questCadenceTypeEnum("cadence_type").notNull(),
        isActive: boolean("is_active").notNull().default(true),
        startsAt: timestamp("starts_at", { withTimezone: true }),
        endsAt: timestamp("ends_at", { withTimezone: true }),
        chainId: text("chain_id"),
        chainStep: integer("chain_step"),
        requiresClaimToUnlockNext: boolean("requires_claim_to_unlock_next").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("quest_definitions_code_unique_idx").on(t.code),
        uniqueIndex("quest_definitions_chain_step_unique_idx").on(t.chainId, t.chainStep),
        index("quest_definitions_cadence_type_idx").on(t.cadenceType),
        check(
            "quest_definitions_chain_shape_chk",
            sql`(
                (${t.chainId} is null and ${t.chainStep} is null)
                or
                (${t.chainId} is not null and ${t.chainStep} >= 1)
            )`
        ),
        check(
            "quest_definitions_active_window_order_chk",
            sql`${t.startsAt} is null or ${t.endsAt} is null or ${t.endsAt} > ${t.startsAt}`
        ),
    ]
);

// Objective rows are data-driven gameplay rules.
// objective_shape enforces valid parameter combinations per objective type.
export const questObjectives = pgTable(
    "quest_objectives",
    {
        id: serial("id").primaryKey(),
        questDefinitionId: integer("quest_definition_id")
            .notNull()
            .references(() => questDefinitions.id, { onDelete: "cascade" }),
        objectiveOrder: integer("objective_order").notNull(),
        objectiveType: questObjectiveTypeEnum("objective_type").notNull(),
        targetCount: integer("target_count").notNull().default(1),
        targetMapId: integer("target_map_id"),
        targetStageId: integer("target_stage_id"),
        targetEnemyKey: text("target_enemy_key"),
        targetMinClearGrade: clearGradeEnum("target_min_clear_grade"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("quest_objectives_quest_order_unique_idx").on(t.questDefinitionId, t.objectiveOrder),
        index("quest_objectives_quest_definition_id_idx").on(t.questDefinitionId),
        check("quest_objectives_order_positive_chk", sql`${t.objectiveOrder} >= 1`),
        check("quest_objectives_target_count_positive_chk", sql`${t.targetCount} >= 1`),
        check(
            "quest_objectives_objective_shape_chk",
            sql`(
                (${t.objectiveType} = 'kill_count' and ${t.targetEnemyKey} is not null and ${t.targetMapId} is null and ${t.targetStageId} is null and ${t.targetMinClearGrade} is null)
                or
                (${t.objectiveType} = 'stage_enter' and ${t.targetMapId} is not null and ${t.targetStageId} is not null and ${t.targetEnemyKey} is null and ${t.targetMinClearGrade} is null)
                or
                (${t.objectiveType} = 'stage_clear' and ${t.targetMapId} is not null and ${t.targetStageId} is not null and ${t.targetEnemyKey} is null and ${t.targetMinClearGrade} is null)
                or
                (${t.objectiveType} = 'stage_clear_min_grade' and ${t.targetMapId} is not null and ${t.targetStageId} is not null and ${t.targetEnemyKey} is null and ${t.targetMinClearGrade} is not null)
            )`
        ),
    ]
);

// Canonical grade ranking enables deterministic X+ comparisons.
export const questGradeRanks = pgTable(
    "quest_grade_ranks",
    {
        grade: clearGradeEnum("grade").primaryKey(),
        rankValue: integer("rank_value").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("quest_grade_ranks_rank_value_unique_idx").on(t.rankValue),
        check("quest_grade_ranks_rank_value_bounds_chk", sql`${t.rankValue} between 1 and 7`),
    ]
);

// Reward rows support resources, equipment grants, and ship grants.
// reward_shape enforces exactly one payload domain per row.
export const questRewards = pgTable(
    "quest_rewards",
    {
        id: serial("id").primaryKey(),
        questDefinitionId: integer("quest_definition_id")
            .notNull()
            .references(() => questDefinitions.id, { onDelete: "cascade" }),
        rewardType: questRewardTypeEnum("reward_type").notNull(),
        resourceType: allResourceTypes("resource_type"),
        equipmentTemplateCode: text("equipment_template_code").references(() => equipmentTemplates.code, { onDelete: "restrict" }),
        shipTemplateCode: text("ship_template_code").references(() => shipTemplates.code, { onDelete: "restrict" }),
        amount: integer("amount").notNull().default(1),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("quest_rewards_quest_definition_id_idx").on(t.questDefinitionId),
        check("quest_rewards_amount_positive_chk", sql`${t.amount} > 0`),
        check(
            "quest_rewards_ship_amount_one_chk",
            sql`${t.rewardType} <> 'ship' or ${t.amount} = 1`
        ),
        check(
            "quest_rewards_reward_shape_chk",
            sql`(
                (${t.rewardType} = 'resource' and ${t.resourceType} is not null and ${t.equipmentTemplateCode} is null and ${t.shipTemplateCode} is null)
                or
                (${t.rewardType} = 'equipment' and ${t.resourceType} is null and ${t.equipmentTemplateCode} is not null and ${t.shipTemplateCode} is null)
                or
                (${t.rewardType} = 'ship' and ${t.resourceType} is null and ${t.equipmentTemplateCode} is null and ${t.shipTemplateCode} is not null)
            )`
        ),
    ]
);

// Materialized cadence windows used by reset/assignment workers.
// one_time is excluded by constraint because it has no recurring window.
export const questCadenceWindows = pgTable(
    "quest_cadence_windows",
    {
        id: serial("id").primaryKey(),
        cadenceType: questCadenceTypeEnum("cadence_type").notNull(),
        periodKey: text("period_key").notNull(),
        windowStartAt: timestamp("window_start_at", { withTimezone: true }).notNull(),
        windowEndAt: timestamp("window_end_at", { withTimezone: true }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("quest_cadence_windows_cadence_period_unique_idx").on(t.cadenceType, t.periodKey),
        index("quest_cadence_windows_cadence_type_idx").on(t.cadenceType),
        check(
            "quest_cadence_windows_recurring_only_chk",
            sql`${t.cadenceType} <> 'one_time'`
        ),
        check(
            "quest_cadence_windows_window_order_chk",
            sql`${t.windowEndAt} > ${t.windowStartAt}`
        ),
    ]
);
