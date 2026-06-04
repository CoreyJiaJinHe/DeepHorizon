import {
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
import { playerEquipment, shipTemplates, rosterEntries, users } from "../schema";

// Saved fleet compositions separate from active fleets.
export const fleetPresets = pgTable(
    "fleet_presets",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        sortOrder: integer("sort_order").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userIdx: index("fleet_presets_user_id_idx").on(t.userId),
        userSortUnique: uniqueIndex("fleet_presets_user_sort_order_unique_idx").on(t.userId, t.sortOrder),
        sortOrderNonNegative: check("fleet_presets_sort_order_non_negative_chk", sql`${t.sortOrder} >= 0`),
    })
);

export const fleetPresetMembers = pgTable(
    "fleet_preset_members",
    {
        id: serial("id").primaryKey(),
        fleetPresetId: integer("fleet_preset_id")
            .notNull()
            .references(() => fleetPresets.id, { onDelete: "cascade" }),
        slotIndex: integer("slot_index").notNull(),
        rosterEntryId: integer("roster_entry_id")
            .notNull()
            .references(() => rosterEntries.id, { onDelete: "restrict" }),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        fleetPresetIdx: index("fleet_preset_members_fleet_preset_id_idx").on(t.fleetPresetId),
        slotUnique: uniqueIndex("fleet_preset_members_slot_unique_idx").on(t.fleetPresetId, t.slotIndex),
        slotIndexBounds: check("fleet_preset_members_slot_index_bounds_chk", sql`${t.slotIndex} between 0 and 5`),
        preventDuplicate: uniqueIndex("fleet_preset_members_ship_unique_per_preset_idx").on(t.fleetPresetId, t.rosterEntryId)
    })
);

export const fleetPresetsRelations = relations(fleetPresets, ({ many }) => ({
    members: many(fleetPresetMembers),
}));


// Define relations for Fleet Members
// 2. Updated Fleet Members Relations (Now includes the ship/roster entry)
export const fleetPresetMembersRelations = relations(fleetPresetMembers, ({ one }) => ({
    preset: one(fleetPresets, {
        fields: [fleetPresetMembers.fleetPresetId],
        references: [fleetPresets.id],
    }),
    shipDetails: one(rosterEntries, {
        fields: [fleetPresetMembers.rosterEntryId],
        references: [rosterEntries.id],
    }),
}));
// 3. Add Roster Entries Relations (If not already defined)
export const rosterEntriesRelations = relations(rosterEntries, ({ many }) => ({
    presetMemberships: many(fleetPresetMembers),
}));

{/*Add this in server later to prevent multiple of the same ship from being placed into the same preset fleet.
function validateFleetComposition(selectedRosterShips: RosterShip[]) {
  // Extract just the template IDs (e.g., [EnterpriseID, EnterpriseID, DestroyerID])
  const templateIds = selectedRosterShips.map(ship => ship.shipTemplateId);
  
  // A Set removes duplicates. If the size changes, a duplicate exists!
  const hasDuplicateTypes = new Set(templateIds).size !== templateIds.length;

  if (hasDuplicateTypes) {
    throw new Error("You cannot have more than one copy of the same ship type in a single fleet!");
  }
}
*/}



// Saved ship equipment loadouts separate from active assignments.
export const shipEquipmentPresets = pgTable(
    "ship_equipment_presets",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        shipTemplateId: integer("ship_template_id")
            .references(() => shipTemplates.id, { onDelete: "set null" }),
        sortOrder: integer("sort_order").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userIdx: index("ship_equipment_presets_user_id_idx").on(t.userId),
        userSortUnique: uniqueIndex("ship_equipment_presets_user_sort_order_unique_idx").on(t.userId, t.sortOrder),
        sortOrderNonNegative: check("ship_equipment_presets_sort_order_non_negative_chk", sql`${t.sortOrder} >= 0`),
    })
);

export const shipEquipmentPresetItems = pgTable(
    "ship_equipment_preset_items",
    {
        id: serial("id").primaryKey(),
        shipEquipmentPresetId: integer("ship_equipment_preset_id")
            .notNull()
            .references(() => shipEquipmentPresets.id, { onDelete: "cascade" }),
        slotIndex: integer("slot_index").notNull(),
        playerEquipmentId: integer("player_template_id")
            .notNull()
            .references(() => playerEquipment.id, { onDelete: "restrict" }),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        shipEquipmentPresetIdx: index("ship_equipment_preset_items_preset_id_idx").on(t.shipEquipmentPresetId),
        slotUnique: uniqueIndex("ship_equipment_preset_items_slot_unique_idx").on(t.shipEquipmentPresetId, t.slotIndex),
        slotIndexBounds: check("ship_equipment_preset_items_slot_index_bounds_chk", sql`${t.slotIndex} between 0 and 5`),
    })
);
