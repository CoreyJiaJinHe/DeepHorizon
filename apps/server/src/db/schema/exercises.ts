import { pgTable, integer, text, boolean, timestamp, primaryKey, check, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";


export interface NpcFleetPayload {
    exerciseFleetTemplateCode: string; // e.g., "npc_boss_tier1"
    units: Array<{
        unitName: any;
        unitTemplateCode: string;
        unitLevel: number;
        equipmentCodes: string[];
    }>;
}

export const playerExerciseBoard= pgTable(
    "player_exercise_board",
    {
        userId: integer("user_id").notNull().references(()=>users.id, {onDelete:"cascade"}),
        slotIndex: integer("slot_index").notNull(), //0 through 4

        targetUserId: integer("target_user_id").references(() => users.id, { onDelete: "set null" }),

        npcFleetPayload: jsonb("npc_fleet_payload").$type<NpcFleetPayload>(),

        isDefeated: boolean("is_defeated").notNull().default(false),
        refreshedAt: timestamp("refreshed_at", { withTimezone: true }).notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.userId, t.slotIndex] }),
        slotBounds: check("pvp_slot_bounds_chk", sql`${t.slotIndex} between 0 and 4`),
    })
);