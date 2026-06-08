import { sql } from "drizzle-orm";
import {
    boolean,
    check,
    foreignKey,
    index,
    integer,
    jsonb,
    pgEnum,
    pgTable,
    serial,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";

import { fleets } from "./fleets";
import { users } from "./users";
import { worldStageNodes, worldStageRouteBranches, worldStages, worldRouteModeType } from "./world";

export const sortieStateEnum = pgEnum("sortie_state", [
    "started",
    "navigating",
    "resolving_node",
    "awaiting_manual_choice",
    "battle_result",
    "withdrawn",
    "cleared",
    "failed",
    "finalized",
]);

export const sortieFinalizationReasonEnum = pgEnum("sortie_finalization_reason", [
    "disconnect",
    "timeout",
    "explicit",
]);

export const sortieRequiredActionEnum = pgEnum("sortie_required_action", [
    "none",
    "choose_edge",
    "choose_formation",
    "ack_result",
]);

export const sortieNodeOutcomeTypeEnum = pgEnum("sortie_node_outcome_type", [
    "navigation",
    "resource",
    "combat",
    "boss",
    "withdraw",
    "other",
]);

export const sortieManualChoiceStatusEnum = pgEnum("sortie_manual_choice_status", [
    "pending",
    "resolved",
    "expired",
]);

export const sortieBattleResultEnum = pgEnum("sortie_battle_result", [
    "ss_victory",
    "s_victory",
    "a_victory",
    "b_victory",
    "c_draw",
    "d_defeat"
]);

export const sortieFormationEnum = pgEnum("sortie_formation", [
    "line_ahead",
    "eschelon",
    "diamond",
    "line_abreast",
    "double_line",
]);

// One active canonical runtime row per sortie.
// Retention/read-model policy:
// 1) Exactly one active sortie is allowed per user via a partial unique index.
// 2) Finalized rows are historical runtime checkpoints, not permanent archives.
// 3) Worker cleanup should purge finalized rows older than configured retention
//    (default 24h, configurable up to 7d).
// 4) User-facing history endpoints should return only a capped recent window
//    (default last 5 finalized sorties).
export const playerSorties = pgTable(
    "player_sorties",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        fleetId: integer("fleet_id").notNull().references(() => fleets.id, { onDelete: "restrict" }),
        
        // COMPOSITE CONTEXT TRACKING (Safely links tracking state to localized ids)
        worldId: integer("world_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        currentNodeId: integer("current_node_id"), 
        
        state: sortieStateEnum("state").notNull().default("started"),
        phaseToken: text("phase_token").notNull(),
        phaseIndex: integer("phase_index").notNull().default(0),
        pendingManualChoice: boolean("pending_manual_choice").notNull().default(false),
        disconnectFinalizationPending: boolean("disconnect_finalization_pending").notNull().default(false),
        startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
        lastTransitionAt: timestamp("last_transition_at", { withTimezone: true }).defaultNow().notNull(),
        endedAt: timestamp("ended_at", { withTimezone: true }),
        finalizedAt: timestamp("finalized_at", { withTimezone: true }),
        finalizationReason: sortieFinalizationReasonEnum("finalization_reason"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        // Enforce max 1 active session per player
        uniqueIndex("player_sorties_user_active_unique_idx")
            .on(t.userId)
            .where(sql`${t.state} in ('started', 'navigating', 'resolving_node', 'awaiting_manual_choice', 'battle_result')`),
            
        // FIX 2: Enforce that the currently active token is unique per active session
        uniqueIndex("player_sorties_user_active_token_unique_idx")
            .on(t.userId, t.phaseToken)
            .where(sql`${t.state} in ('started', 'navigating', 'resolving_node', 'awaiting_manual_choice', 'battle_result')`),

        index("player_sorties_user_state_idx").on(t.userId, t.state),
        index("player_sorties_user_finalized_at_idx").on(t.userId, t.finalizedAt),
        index("player_sorties_finalized_at_idx").on(t.finalizedAt),
        index("player_sorties_world_stage_idx").on(t.worldId, t.worldStageId),
        
        // COMPOSITE LINK GATES: Lock the active trajectory down to the current localized world + stage unit
        foreignKey({
            columns: [t.worldId, t.worldStageId],
            foreignColumns: [worldStages.worldTemplateId, worldStages.id]
        }).onDelete("restrict"),
        
        // COMPOSITE LINK GATES: Safely verify that the node the user is standing on exists within this exact world and stage layout
        // FIX 1: Set to RESTRICT to prevent template deletions from breaking active player sessions
        foreignKey({
            columns: [t.worldId, t.worldStageId, t.currentNodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id]
        }).onDelete("restrict"),

        check("player_sorties_phase_index_non_negative_chk", sql`${t.phaseIndex} >= 0`),
        check("player_sorties_ended_after_started_chk", sql`${t.endedAt} is null or ${t.endedAt} >= ${t.startedAt}`),
        check("player_sorties_finalized_after_ended_chk", sql`${t.finalizedAt} is null or (${t.endedAt} is not null and ${t.finalizedAt} >= ${t.endedAt})`),
    ]
);

// Ordered node traversal history and per-node outcome payload.
export const playerSortieNodeVisits = pgTable(
    "player_sortie_node_visits",
    {
        id: serial("id").primaryKey(),
        playerSortieId: integer("player_sortie_id").notNull().references(() => playerSorties.id, { onDelete: "cascade" }),
        
        // Node identifiers matching the parent coordinate space
        worldId: integer("world_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        nodeId: integer("node_id").notNull(),
        
        visitOrder: integer("visit_order").notNull(),
        routeMode: worldRouteModeType("route_mode").notNull().default("auto"),
        selectedRouteId: integer("selected_route_id"),
        outcomeType: sortieNodeOutcomeTypeEnum("outcome_type").notNull().default("navigation"),
        outcomePayload: jsonb("outcome_payload").$type<Record<string, unknown>>().notNull().default({}),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        foreignKey({
            name: "psnv_route_fk",
            columns: [t.selectedRouteId],
            foreignColumns: [worldStageRouteBranches.id],
        }).onDelete("cascade"),
        
        // COMPOSITE FK: Verifies the history track row matches a real node structure
        foreignKey({
            columns: [t.worldId, t.worldStageId, t.nodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id]
        }).onDelete("restrict"),

        uniqueIndex("player_sortie_node_visits_sortie_order_unique_idx").on(t.playerSortieId, t.visitOrder),
        index("player_sortie_node_visits_sortie_idx").on(t.playerSortieId),
        index("player_sortie_node_visits_node_idx").on(t.worldId, t.worldStageId, t.nodeId),
        check("player_sortie_node_visits_order_positive_chk", sql`${t.visitOrder} >= 1`),
    ]
);

// Pending/resolved manual navigation decision records.
export const playerSortieManualChoices = pgTable(
    "player_sortie_manual_choices",
    {
        id: serial("id").primaryKey(),
        playerSortieId: integer("player_sortie_id").notNull(),
        nodeVisitId: integer("node_visit_id"),
        
        worldId: integer("world_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        nodeId: integer("node_id").notNull(),
        
        choiceToken: text("choice_token").notNull(),
        allowedEdgeIds: jsonb("allowed_edge_ids").$type<number[]>().notNull().default([]),
        selectedRouteId: integer("selected_route_id"),
        status: sortieManualChoiceStatusEnum("status").notNull().default("pending"),
        expiresAt: timestamp("expires_at", { withTimezone: true }),
        resolvedAt: timestamp("resolved_at", { withTimezone: true }),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        foreignKey({ name: "psmc_sortie_fk", columns: [t.playerSortieId], foreignColumns: [playerSorties.id] }).onDelete("cascade"),
        foreignKey({ name: "psmc_visit_fk", columns: [t.nodeVisitId], foreignColumns: [playerSortieNodeVisits.id] }).onDelete("cascade"),
        foreignKey({ name: "psmc_route_fk", columns: [t.selectedRouteId], foreignColumns: [worldStageRouteBranches.id] }).onDelete("set null"),
        
        foreignKey({
            columns: [t.worldId, t.worldStageId, t.nodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id]
        }).onDelete("restrict"),

        uniqueIndex("player_sortie_manual_choices_choice_token_unique_idx").on(t.choiceToken),
        index("player_sortie_manual_choices_sortie_status_idx").on(t.playerSortieId, t.status),
        check("player_sortie_manual_choices_resolution_shape_chk", sql`(${t.status} = 'resolved' and ${t.resolvedAt} is not null and ${t.selectedRouteId} is not null) or (${t.status} <> 'resolved')`),
    ]
);

// Immutable combat snapshot rows per combat resolution.
export const playerSortieBattleSnapshots = pgTable(
    "player_sortie_battle_snapshots",
    {
        id: serial("id").primaryKey(),
        playerSortieId: integer("player_sortie_id").notNull(),
        nodeVisitId: integer("node_visit_id"),
        
        worldId: integer("world_id").notNull(),
        worldStageId: integer("world_stage_id").notNull(),
        nodeId: integer("node_id").notNull(),
        
        formation: sortieFormationEnum("formation").notNull(),
        battleResult: sortieBattleResultEnum("battle_result").notNull(),
        expDelta: integer("exp_delta").notNull().default(0),
        resourceDelta: jsonb("resource_delta").$type<Record<string, unknown>>().notNull().default({}),
        rewardPayload: jsonb("reward_payload").$type<Record<string, unknown>>().notNull().default({}),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        foreignKey({ name: "psbs_sortie_fk", columns: [t.playerSortieId], foreignColumns: [playerSorties.id] }).onDelete("cascade"),
        foreignKey({ name: "psbs_visit_fk", columns: [t.nodeVisitId], foreignColumns: [playerSortieNodeVisits.id] }).onDelete("cascade"),
        
        foreignKey({
            columns: [t.worldId, t.worldStageId, t.nodeId],
            foreignColumns: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id]
        }).onDelete("restrict"),

        index("player_sortie_battle_snapshots_sortie_idx").on(t.playerSortieId),
        check("player_sortie_battle_snapshots_exp_non_negative_chk", sql`${t.expDelta} >= 0`),
    ]
);

// Phase transition audit rows for deterministic client playback and replay-safe transitions.
export const playerSortiePhaseTransitions = pgTable(
    "player_sortie_phase_transitions",
    {
        id: serial("id").primaryKey(),
        playerSortieId: integer("player_sortie_id").notNull(),
        phaseIndex: integer("phase_index").notNull(),
        fromState: sortieStateEnum("from_state").notNull(),
        toState: sortieStateEnum("to_state").notNull(),
        phaseToken: text("phase_token").notNull(),
        requiredAction: sortieRequiredActionEnum("required_action").notNull().default("none"),
        payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        foreignKey({
            name: "pspt_sortie_fk",
            columns: [t.playerSortieId],
            foreignColumns: [playerSorties.id],
        }).onDelete("cascade"),
        uniqueIndex("player_sortie_phase_transitions_sortie_phase_unique_idx").on(t.playerSortieId, t.phaseIndex),
        uniqueIndex("player_sortie_phase_transitions_sortie_token_unique_idx")
            .on(t.playerSortieId, t.phaseToken),
        index("player_sortie_phase_transitions_sortie_idx").on(t.playerSortieId),
        check("player_sortie_phase_transitions_phase_non_negative_chk", sql`${t.phaseIndex} >= 0`),
    ]
);
