import {
    boolean,
    check,
    integer,
    pgTable,
    serial,
    timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { shipTemplates, users } from "../schema";

export const rosterEntries= pgTable(
    "roster_entries",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        shipTemplateId: integer("ship_template_id").notNull().references(() => shipTemplates.id, { onDelete: "restrict" }),
        level: integer("level").notNull().default(1),
        maxHp: integer("max_hp").notNull(),
        currentHp: integer("current_hp").notNull(),
        isLocked: boolean("is_locked").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        levelPositive: check("roster_entries_level_positive_chk", sql`${t.level} >= 1`),
        maxHpPositive: check("roster_entries_max_hp_positive_chk", sql`${t.maxHp} > 0`),
        currentHpBounds: check("roster_entries_current_hp_bounds_chk", sql`${t.currentHp} between 0 and ${t.maxHp}`),
    })
);

// export const rosterEntryEquipment = pgTable(
//     "roster_entry_equipment",
//     {
//         rosterEntryId: integer("roster_entry_id")
//             .notNull()
//             .references(() => rosterEntries.id, { onDelete: "cascade" }),
//         slotIndex: integer("slot_index").notNull(),
//         equipmentTemplateId: integer("equipment_template_id")
//             .notNull()
//             .references(() => equipmentTemplates.id, { onDelete: "restrict" }),
//     },
//     (t) => ({
//         pk: primaryKey({ columns: [t.rosterEntryId, t.slotIndex] }),
//     })
// );