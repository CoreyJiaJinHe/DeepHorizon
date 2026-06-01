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
import { sql } from "drizzle-orm";

export const worldStageType = pgEnum("world_stage_type", ["normal", "special"]);
export const worldNodeType = pgEnum("world_node_type", ["start", "normal", "boss", "dead_end"]);
export const worldRouteConditionType = pgEnum("world_route_condition_type", ["composition", "line_of_sight"]);
export const worldRouteModeType = pgEnum("world_route_mode_type", ["auto", "manual"]);

export const worldTemplates = pgTable(
    "world_templates",
    {
        id: serial("id").primaryKey(),
        name: text("name").notNull().unique(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    }
);

export const worldStages = pgTable(
    "world_stages",
    {
        id: serial("id").primaryKey(),
        worldTemplateId: integer("world_template_id").notNull().references(() => worldTemplates.id, { onDelete: "cascade" }),
        stageNumber: integer("stage_number").notNull(),
        stageType: worldStageType("stage_type").notNull(),
        name: text("name").notNull(),
        clearsRequired: integer("clears_required").notNull().default(1),
        hasBossHealthBar: boolean("has_boss_health_bar").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
        nodeCount: integer("node_count").notNull().default(2),
    },
    (t) => [
        uniqueIndex("world_stages_world_template_id_stage_number_idx").on(t.worldTemplateId, t.stageNumber),
        check("world_stages_stage_number_bounds_chk", sql`${t.stageNumber} between 1 and 7`),
        check("world_stages_node_count_bounds_chk", sql`${t.nodeCount} between 2 and 19`),
        check("world_stages_clears_required_bounds_chk", sql`${t.clearsRequired} >= 1`),
        check(
            "world_stages_boss_health_bar_requires_multiple_clears_chk",
            sql`(${t.hasBossHealthBar} = false) or (${t.clearsRequired} >= 2)`
        ),
        check(
            "world_stages_stage_type_by_number_chk",
            sql`(${t.stageNumber} between 1 and 4 and ${t.stageType} = 'normal') or (${t.stageNumber} between 5 and 7 and ${t.stageType} = 'special')`
        ),
    ]
);

export const worldStageNodes = pgTable(
    "world_stage_nodes",
    {
        id: serial("id").primaryKey(),
        worldStageId: integer("world_stage_id").notNull().references(() => worldStages.id, { onDelete: "cascade" }),
        nodeCode: text("node_code").notNull(),
        nodeType: worldNodeType("node_type").notNull().default("normal"),
        nodeIndex: integer("node_index").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("world_stage_nodes_stage_node_code_idx").on(t.worldStageId, t.nodeCode),
        uniqueIndex("world_stage_nodes_stage_node_index_idx").on(t.worldStageId, t.nodeIndex),
        index("world_stage_nodes_world_stage_id_idx").on(t.worldStageId),
        check("world_stage_nodes_node_index_bounds_chk", sql`${t.nodeIndex} between 1 and 19`),
    ]
);

export const worldStageRoutes = pgTable(
    "world_stage_routes",
    {
        id: serial("id").primaryKey(),
        worldStageId: integer("world_stage_id").notNull().references(() => worldStages.id, { onDelete: "cascade" }),
        fromNodeId: integer("from_node_id").notNull().references(() => worldStageNodes.id, { onDelete: "cascade" }),
        routeMode: worldRouteModeType("route_mode").notNull().default("auto"),
        successNodeId: integer("success_node_id").notNull().references(() => worldStageNodes.id, { onDelete: "restrict" }),
        failureNodeId: integer("failure_node_id").notNull().references(() => worldStageNodes.id, { onDelete: "restrict" }),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("world_stage_routes_stage_from_node_idx").on(t.worldStageId, t.fromNodeId),
        index("world_stage_routes_world_stage_id_idx").on(t.worldStageId),
        index("world_stage_routes_success_node_id_idx").on(t.successNodeId),
        index("world_stage_routes_failure_node_id_idx").on(t.failureNodeId),
        check(
            "world_stage_routes_success_failure_different_chk",
            sql`${t.successNodeId} <> ${t.failureNodeId}`
        ),
    ]
);

export const worldStageRouteConditions = pgTable(
    "world_stage_route_conditions",
    {
        id: serial("id").primaryKey(),
        routeId: integer("route_id").notNull().references(() => worldStageRoutes.id, { onDelete: "cascade" }),
        conditionType: worldRouteConditionType("condition_type").notNull(),
        ruleExpression: text("rule_expression").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("world_stage_route_conditions_route_type_idx").on(t.routeId, t.conditionType),
        index("world_stage_route_conditions_route_id_idx").on(t.routeId),
    ]
);

// TODO(world-rules): Add service validations and/or DB triggers for cross-row constraints.
// 1) Each world must end up with 4..7 stages (normal stages 1..4, special stages 5..7).
// 2) Each stage must contain 2..19 nodes in world_stage_nodes.
// 3) fromNodeId/successNodeId/failureNodeId must all belong to the same worldStageId.
// 4) failureNodeId should point to a dead_end node for off-route outcomes.
// 5) Boss routing should require at least one composition and/or line_of_sight condition row.