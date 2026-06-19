import { sql } from "drizzle-orm";
import {
    boolean,
    check,
    index,
    integer,
    pgTable,
    serial,
    timestamp,
    uniqueIndex,
    primaryKey,
    text
} from "drizzle-orm/pg-core";

import { equipmentTemplates } from "./equipment";
import { rosterEntries } from "./roster";
import { users } from "./users";

// Player-owned equipment instances copied from templates.
// upgradeLevel tracks modernization/refit progression for this specific item instance.
export const playerEquipment = pgTable(
    "player_equipment",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        equipmentTemplateCode: text("equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "restrict", onUpdate: "cascade" }),
        upgradeLevel: integer("upgrade_level").notNull().default(0),
        isLocked: boolean("is_locked").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userIdx: index("player_equipment_user_id_idx").on(t.userId),
        templateCodeIdx: index("player_equipment_template_code_idx").on(t.equipmentTemplateCode),
        upgradeLevelBounds: check(
            "player_equipment_upgrade_level_bounds_chk",
            sql`${t.upgradeLevel} between 0 and 10`
        ),
    })
);

// Active assignment of owned equipment into roster slot positions.
// A playerEquipment item can only be mounted once at a time.
export const rosterEquipmentAssignments = pgTable(
    "roster_equipment_assignments",
    {
        id: serial("id").primaryKey(),
        rosterEntryId: integer("roster_entry_id")
            .notNull()
            .references(() => rosterEntries.id, { onDelete: "cascade" }),
        slotIndex: integer("slot_index").notNull(),
        playerEquipmentId: integer("player_equipment_id")
            // .notNull()
            .references(() => playerEquipment.id, { onDelete: "set null" }),
        planesAllocated: integer("planes_allocated").notNull().default(0),


        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        rosterSlotUnique: uniqueIndex("roster_equipment_assignments_roster_slot_unique_idx").on(t.rosterEntryId, t.slotIndex),
        playerEquipmentUnique: uniqueIndex("roster_equipment_assignments_player_equipment_unique_idx").on(t.playerEquipmentId),
        rosterEntryIdx: index("roster_equipment_assignments_roster_entry_idx").on(t.rosterEntryId),
        slotIndexBounds: check("roster_equipment_assignments_slot_index_bounds_chk", sql`${t.slotIndex} between 0 and 5`),
        planesAllocatedNonNegative: check("roster_equipment_assignments_planes_allocated_chk", sql`${t.planesAllocated} >= 0`),
    })
);


//Player equipment recipes
//PLAYER DISCOVERY / LEDGER INDEX
// Tracks player completion. This serves as the "Gatekeeper" check for crafting.
// When a player gets a ship holding gear OR hits the RNG pool, write a row here.
export const playerDiscoveredEquipment = pgTable(
    "player_discovered_equipment",
    {
        userId: integer("user_id").notNull(), // Points to your core user/profile table
        equipmentTemplateCode: integer("equipment_template_code")
            .notNull()
            .references(() => equipmentTemplates.code, { onDelete: "cascade" }),
        discoveredAt: timestamp("discovered_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.userId, t.equipmentTemplateCode] }),
    })
);