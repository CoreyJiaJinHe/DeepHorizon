import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	foreignKey,
	index,
	integer,
	pgEnum,
	pgTable,
	serial,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./users";
import {
	clearGradeEnum,
	questCadenceWindows,
	questDefinitions,
	questObjectives,
} from "./quests";

// Runtime status for a player's quest assignment.
export const playerQuestStatusEnum = pgEnum("player_quest_status", [
	"locked",
	"available",
	"completed",
	"claimed",
	"expired",
]);

export const playerQuests = pgTable(
	"player_quests",
	{
		id: serial("id").primaryKey(),
		userId: integer("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		questDefinitionId: integer("quest_definition_id")
			.notNull()
			.references(() => questDefinitions.id, { onDelete: "cascade" }),
		cadenceWindowId: integer("cadence_window_id")
			.references(() => questCadenceWindows.id, { onDelete: "set null" }),
		status: playerQuestStatusEnum("status").notNull().default("locked"),
		assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow().notNull(),
		completedAt: timestamp("completed_at", { withTimezone: true }),
		claimedAt: timestamp("claimed_at", { withTimezone: true }),
		claimIdempotencyKey: text("claim_idempotency_key"),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
	},
	// oneTimeQuestUnique prevents duplicate lifetime assignments.
	// claimIdempotencyKeyUnique protects reward settlement retries.
	(t) => [
		uniqueIndex("player_quests_user_quest_cadence_unique_idx").on(
			t.userId,
			t.questDefinitionId,
			t.cadenceWindowId
		),
		uniqueIndex("player_quests_one_time_unique_idx")
			.on(t.userId, t.questDefinitionId)
			.where(sql`${t.cadenceWindowId} is null`),
		uniqueIndex("player_quests_claim_idempotency_key_unique_idx")
			.on(t.claimIdempotencyKey)
			.where(sql`${t.claimIdempotencyKey} is not null`),
		index("player_quests_user_id_idx").on(t.userId),
		index("player_quests_status_idx").on(t.status),
		check(
			"player_quests_claim_after_complete_chk",
			sql`${t.claimedAt} is null or ${t.completedAt} is not null`
		),
	]
);

// Per-objective progress rows for each player quest assignment.
export const playerQuestObjectiveProgress = pgTable(
	"player_quest_objective_progress",
	{
		id: serial("id").primaryKey(),
		playerQuestId: integer("player_quest_id").notNull(),
		questObjectiveId: integer("quest_objective_id").notNull(),
		progressCount: integer("progress_count").notNull().default(0),
		bestClearGrade: clearGradeEnum("best_clear_grade"),
		isComplete: boolean("is_complete").notNull().default(false),
		completedAt: timestamp("completed_at", { withTimezone: true }),
		updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(t) => [
		foreignKey({
			name: "pqop_pq_fk",
			columns: [t.playerQuestId],
			foreignColumns: [playerQuests.id],
		}).onDelete("cascade"),
		foreignKey({
			name: "pqop_qobj_fk",
			columns: [t.questObjectiveId],
			foreignColumns: [questObjectives.id],
		}).onDelete("cascade"),
		uniqueIndex("player_quest_objective_progress_unique_idx").on(
			t.playerQuestId,
			t.questObjectiveId
		),
		index("player_quest_objective_progress_player_quest_idx").on(t.playerQuestId),
		check(
			"player_quest_objective_progress_count_non_negative_chk",
			sql`${t.progressCount} >= 0`
		),
		check(
			"player_quest_objective_progress_completion_timestamp_shape_chk",
			sql`(${t.isComplete} = false and ${t.completedAt} is null) or (${t.isComplete} = true and ${t.completedAt} is not null)`
		),
	]
);

// Quest cadence lifecycle requirements (service/worker contract, not enforced by static DB checks alone):
// 1) Duplicate prevention for recurring cadences:
//    The unique index on (user_id, quest_definition_id, cadence_window_id) guarantees one row per cadence window.
//    Example: daily quest A can have one row for 2026-05-29 and one row for 2026-05-30, never two rows for the same day.
//
// 2) Expiry at cadence boundary:
//    If a recurring quest is not claimed before its cadence window ends at the universal reset boundary,
//    it must transition to status='expired'. This includes in-progress or completed-but-unclaimed rows.
//
// 3) Re-assignment after reset:
//    At the next cadence window start, a new player_quests row must be created for the new cadence_window_id,
//    allowing the player to do the quest again without mutating prior-window history.
//
// 4) Boundary schedule (universal reset, no per-user timezone):
//    - daily: every day at DAILY_RESET_HOUR_UTC.
//    - weekly: Monday at DAILY_RESET_HOUR_UTC.
//    - monthly: first day of each month at DAILY_RESET_HOUR_UTC.
//    - yearly: January 1st at DAILY_RESET_HOUR_UTC.
//
// 5) One-time quests:
//    one_time quests do not use cadence windows and must never be reassigned after claim.
