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
    foreignKey,
    primaryKey,
    jsonb
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";
import {enemyEncounterPools} from "./enemyEncounter";
import {dropPools} from "./ships-drop-pool";
import {
    worldStageType,
    worldNodeType,
    worldRouteConditionType
} from './enums'
import { StatsMap } from "@deephorizon/shared";

// export const worldStageType =pgEnum("world_stage_type", ["normal","monthly","event"])
// export const worldNodeType = pgEnum("world_node_type", ["normal", "start", "routing", "resource-gain", "resource-lost", "boss", "dead_end"])
export const worldRouteModeType = pgEnum("world_route_mode_type", ["auto", "manual"]);

export const worldTemplates = pgTable(
    "world_templates",
    {
        id: serial("id").primaryKey(),
        name: text("name").notNull().unique(),
        description: text("description"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    }
);

export const worldStages = pgTable(
    "world_stages",
    {
        worldTemplateId: integer("world_template_id").notNull().references(() => worldTemplates.id, { onDelete: "cascade" }),
        id: integer("id").notNull().default(1), // Resets! Can be '1' in World 1, and '1' in World 2
        
        // stageNumber: integer("stage_number").notNull(),
        stageType: worldStageType("stage_type").notNull(),
        name: text("name").notNull(),
        description: text("description"),
        
        recommendedFleetStats: jsonb("recommended_fleet_stats").$type<StatsMap>(),

        clearsRequired: integer("clears_required").notNull().default(1),
        hasBossHealthBar: boolean("has_boss_health_bar").notNull().default(false),
        nodeCount: integer("node_count").notNull().default(2),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        primaryKey({ columns: [t.worldTemplateId, t.id] }),

        check("world_stages_id_bounds_chk", sql`${t.id} between 1 and 7`),
        check("world_stages_node_count_bounds_chk", sql`${t.nodeCount} between 2 and 19`),
        check("world_stages_clears_required_bounds_chk", sql`${t.clearsRequired} >= 1`),
        check(
            "world_stages_boss_health_bar_requires_multiple_clears_chk",
            sql`(${t.hasBossHealthBar} = false) or (${t.clearsRequired} >= 2)`
        ),
        check(
            "world_stages_stage_type_by_number_chk",
            sql`(${t.id} between 1 and 4 and ${t.stageType} = 'normal'::world_stage_type) or (${t.id} between 5 and 7 and ${t.stageType} = 'monthly'::world_stage_type)`
        ),
    ]
);

export const worldStageNodes = pgTable(
    "world_stage_nodes",
    {
        worldTemplateId: integer("world_template_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        id: integer("id").notNull(), // Resets! Can be '1' (Node A) in every single stage
        nodeCode: text("node_code").notNull(), // 'A', 'B', 'C'
        nodeType: worldNodeType("node_type").notNull().default("normal"),
        nodeIndex: integer("node_index").notNull(),

        //Enemy encounter pool
        enemyEncounterPoolName: text("enemy_encounter_pool_id")
            .references(() => enemyEncounterPools.name, { onDelete: "set null" }),

        // NEW FEATURE: Phase Tracking for Map Splitting
        phase: integer("phase").notNull().default(1),

        positionX: integer("position_x").notNull().default(0),
        positionY: integer ("position_y").notNull().default(0),

        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
         // A node's true global identity is its entire lineage path
        primaryKey({ columns: [t.worldTemplateId, t.worldStageId, t.id] }),
         // Composite Foreign Key enforces structural lineage back to its exact world stage
        foreignKey({
            columns: [t.worldTemplateId, t.worldStageId],
            foreignColumns: [worldStages.worldTemplateId, worldStages.id],
        }).onDelete("cascade"),

        // Index optimizations scoped safely within each individual stage boundary
        uniqueIndex("world_stage_nodes_stage_node_code_idx").on(t.worldTemplateId, t.worldStageId, t.nodeCode),
        uniqueIndex("world_stage_nodes_stage_node_index_idx").on(t.worldTemplateId, t.worldStageId, t.nodeIndex),
        index("world_stage_nodes_stage_context_idx").on(t.worldTemplateId, t.worldStageId),
        
        // Logical bounds validation
        check("world_stage_nodes_node_index_bounds_chk", sql`${t.nodeIndex} between 1 and 19`),

        // Updated rule: Boss nodes must point to a variations pool, start nodes never do
        check(
            "world_stage_nodes_pool_assignment_rules_chk",
            sql`(${t.nodeType} = 'boss'::world_node_type and ${t.enemyEncounterPoolName} is not null) or 
                (${t.nodeType} = 'start'::world_node_type and ${t.enemyEncounterPoolName} is null) or 
                (${t.nodeType} not in ('boss'::world_node_type, 'start'::world_node_type))`
        ),
    ]
);

export const worldStageRouteBranches = pgTable(
    "world_stage_route_branches",
    {
        id: serial("id").primaryKey(),
        worldTemplateId: integer("world_template_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        
        // Where the fleet is leaving from
        fromNodeId: integer("from_node_id").notNull(),
        // Where the fleet could potentially go
        toNodeId: integer("to_node_id").notNull(),
        
        // Sequence processing priority (1 is evaluated first, then 2, etc.)
        priority: integer("priority").notNull().default(1),
        
        // Mode controls if selection is automated or manual choice
        routeMode: worldRouteModeType("route_mode").notNull().default("auto"),
        
        // Condition logic expression. If null, this acts as the "else / fallback" branch!
        ruleExpression: text("rule_expression") || worldRouteConditionType("rule_expression"),

        // NEW FEATURE: Route only reveals if stage has advanced to this phase
        phase: integer("phase").notNull().default(1),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("world_stage_route_branches_stage_context_idx").on(t.worldTemplateId, t.worldStageId),
        index("world_stage_route_branches_from_node_idx").on(t.worldTemplateId, t.worldStageId, t.fromNodeId),

        // Safeguard lineage: Force fromNode and toNode to stay within the exact same world stage
        foreignKey({
            columns: [t.worldTemplateId, t.worldStageId, t.fromNodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        }).onDelete("cascade"),
        
        foreignKey({
            columns: [t.worldTemplateId, t.worldStageId, t.toNodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        }).onDelete("cascade"),

        // Prevent identical priority clashes out of the same node
        uniqueIndex("world_stage_route_branches_priority_unique_idx").on(t.worldTemplateId, t.worldStageId, t.fromNodeId, t.priority),
        
        // Guardrail: Avoid immediate self-loops
        check("world_stage_route_branches_no_self_loops_chk", sql`${t.fromNodeId} <> ${t.toNodeId}`),
        check("world_stage_route_branches_priority_positive_chk", sql`${t.priority} >= 1`),
    ]
);

export const battleRankEnum = pgEnum("battle_rank", ["S", "A", "B", "C"]);

export const worldStageNodeDrops = pgTable(
    "world_stage_node_drops",
    {
        id: serial("id").primaryKey(),
        
        // Lineage tracking to pinpoint the exact node
        worldTemplateId: integer("world_template_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        worldStageNodeId: integer("world_stage_node_id").notNull(),
        
        // The required rank outcome to qualify for this pool
        minRank: battleRankEnum("min_rank").notNull().default("S"),
        
        // The specific target pool for this outcome
        dropPoolId: integer("drop_pool_id")
            .notNull()
            .references(() => dropPools.id, { onDelete: "cascade" }),
    },
    (t) => [
        // Composite foreign key to guarantee absolute structural alignment with your nodes
        foreignKey({
            columns: [t.worldTemplateId, t.worldStageId, t.worldStageNodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        }).onDelete("cascade"),

        // Prevent configuring the exact same rank threshold twice for a single node
        uniqueIndex("world_stage_node_drops_rank_unique_idx")
            .on(t.worldTemplateId, t.worldStageId, t.worldStageNodeId, t.minRank),
    ]
);

export const worldStagePhaseRules = pgTable(
    "world_stage_phase_rules",
    {
        worldTemplateId: integer("world_template_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        phase: integer("phase").notNull(),
        objectiveType: text("objective_type").notNull().default("kill_boss"), // 'kill_boss', 'reach_node'
        targetNodeId: integer("target_node_id").notNull(),
        clearsRequired: integer("clears_required").notNull().default(1),
    },
    (t) => [
        primaryKey({ columns: [t.worldTemplateId, t.worldStageId, t.phase] }),
        foreignKey({
            columns: [t.worldTemplateId, t.worldStageId, t.targetNodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        }).onDelete("cascade"),
    ]
);

// TODO(world-rules): Add service validations and/or DB triggers for cross-row constraints.
// 1) Each world must end up with 4..7 stages (normal stages 1..4, special stages 5..7).
// 2) Each stage must contain 2..19 nodes in world_stage_nodes.
// 3) fromNodeId/successNodeId/failureNodeId must all belong to the same worldStageId.
// 4) failureNodeId should point to a dead_end node for off-route outcomes.
// 5) Boss routing should require at least one composition and/or line_of_sight condition row.