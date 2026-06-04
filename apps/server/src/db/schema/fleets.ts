import {
    boolean,
    check,
    index,
    integer,
    pgTable,
    serial,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";
import { rosterEntries, users } from "../schema";

export const fleets = pgTable(
    "fleets",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        isLocked: boolean("is_locked").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("fleets_user_id_idx").on(t.userId),
    ]
);

// TODO(fleet-rules): Implement these behavioral rules in service layer and/or DB triggers.
// 1) Fleet size must be min 1 and max 6 members.
// 2) A rosterEntry can only be assigned to one fleet at a time.
//    Reassigning a rosterEntry to a new fleet should remove it from the previous fleet first.
// 3) Removing a member must compact slotIndex values so there are no gaps.
//    Example with zero-based indexing: [0,1,2,3,4,5] remove 3 => [0,1,2,3,4].
// 4) Preserve contiguous ordering semantics for all insert/move/remove operations.

export const fleetMembers = pgTable(
    "fleet_members",
    {
        id: serial("id").primaryKey(),
        fleetId: integer("fleet_id").notNull().references(() => fleets.id, { onDelete: "cascade" }),
        rosterEntryId: integer("roster_entry_id").notNull().references(() => rosterEntries.id, { onDelete: "cascade" }),
        slotIndex: integer("slot_index").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("fleet_members_fleet_slot_unique_idx").on(t.fleetId, t.slotIndex),
        index("fleet_members_fleet_id_idx").on(t.fleetId),
        index("fleet_members_roster_entry_id_idx").on(t.rosterEntryId),
        uniqueIndex("fleet_members_roster_entry_unique_idx").on(t.rosterEntryId),
        check("fleet_members_slot_index_bounds_chk", sql`${t.slotIndex} between 0 and 5`),
    ]
);

// Relations for fleets
export const fleetsRelations = relations(fleets, ({ many }) => ({
    fleetMembers: many(fleetMembers),
}));

// Relations for fleet_members (The join table)
export const fleetMembersRelations = relations(fleetMembers, ({ one }) => ({
    fleet: one(fleets, {
        fields: [fleetMembers.fleetId],
        references: [fleets.id],
    }),
    rosterEntry: one(rosterEntries, {
        fields: [fleetMembers.rosterEntryId],
        references: [rosterEntries.id],
    }),
}));

// Relations for roster_entries
export const rosterEntriesRelations = relations(rosterEntries, ({ one }) => ({
    fleetMember: one(fleetMembers), // One-to-one mapping due to your uniqueIndex
}));