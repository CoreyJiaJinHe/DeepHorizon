import { check, index, integer, pgTable, serial, text, timestamp, uniqueIndex,primaryKey } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { shipTemplates } from "./ships"; 
import { equipmentTemplates } from "./equipment";
import {shipTypeEnum, shipSpeedEnum, shipRangeEnum, } from './enums'

export const enemyTemplates = pgTable(
    "enemy_templates",
    {
        code: text("code").primaryKey(),       // e.g., 'E_RO_I_CLASS_01'
        name: text("name").notNull(),       
        description: text("description").notNull(),
        rarity: integer("rarity").notNull(),
        shipType: shipTypeEnum("ship_type").notNull(),
        
        playableShipTemplateCode: text("playable_ship_template_code")
            .references(() => shipTemplates.code, { onDelete: "set null" }),

        // Base Stats
        firepower: integer("firepower").notNull(),
        torpedo: integer("torpedo").notNull(),
        aa: integer("aa").notNull(),
        armor: integer("armor").notNull(),
        hp: integer("hp").notNull(),
        evasion: integer("evasion").notNull(),
        asw: integer("asw").notNull(),
        los: integer("los").notNull(),
        luck: integer("luck").notNull(),
        airplaneCount: integer("airplane_count").notNull().default(0),
        slotCount: integer("slot_count").notNull().default(1),
        speed: shipSpeedEnum("speed").notNull(),
        range: shipRangeEnum("range").notNull(),
        
        baseExpWorth: integer("base_exp_worth").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("enemy_templates_ship_type_idx").on(t.shipType),
        
        check("enemy_templates_hp_positive_chk", sql`${t.hp} > 0`),
        check("enemy_templates_firepower_non_negative_chk", sql`${t.firepower} >= 0`),
        check("enemy_templates_torpedo_non_negative_chk", sql`${t.torpedo} >= 0`),
        check("enemy_templates_aa_non_negative_chk", sql`${t.aa} >= 0`),
        check("enemy_templates_armor_non_negative_chk", sql`${t.armor} >= 0`),
        check("enemy_templates_evasion_non_negative_chk", sql`${t.evasion} >= 0`),
        check("enemy_templates_asw_non_negative_chk", sql`${t.asw} >= 0`),
        check("enemy_templates_los_non_negative_chk", sql`${t.los} >= 0`),
        check("enemy_templates_luck_non_negative_chk", sql`${t.luck} >= 0`),
        check("enemy_templates_exp_worth_non_negative_chk", sql`${t.baseExpWorth} >= 0`),
    ]
);

// Hard-coded equipment slots for enemies mapping to base gear items
export const enemyTemplateEquipmentSlots = pgTable(
    "enemy_template_equipment_slots",
    {
        //id: serial("id").primaryKey(),
        enemyTemplateCode: text("enemy_template_code")
            .notNull()
            .references(() => enemyTemplates.code, { onDelete: "cascade", onUpdate: "cascade" }),

        slotIndex: integer("slot_index").notNull(),
        
        planesAllocated: integer("planes_allocated").notNull().default(0),
        // This links the enemy slot to a hard-coded base equipment template item
        equipmentTemplateCode: text("equipment_template_code")
            .references(() => equipmentTemplates.code, { onDelete: "restrict" }),
            
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        primaryKey({ columns: [t.enemyTemplateCode, t.slotIndex] }),
        // Ensure an enemy template only has one item configuration per slot index
        // uniqueIndex("enemy_slots_template_index_unique_idx").on(t.enemyTemplateId, t.slotIndex),
        check("enemy_slots_slot_index_bounds_chk", sql`${t.slotIndex} between 0 and 5`),
    ]
);


export const enemyFleets = pgTable(
    "enemy_fleets",
    {
        code: text("code").primaryKey(), // e.g., 'FLEET_WORLD_1_1_BOSS_v1'
        name: text("name").notNull(), // e.g., 'Abyssal Vanguard Fleet'
        description: text ("description"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    }
);

export const enemyFleetMembers = pgTable(
    "enemy_fleet_members",
    {
        id: serial("id").primaryKey(),
        enemyFleetCode: text("enemy_fleet_code")
            .notNull()
            .references(() => enemyFleets.code, { onDelete: "cascade", onUpdate: "cascade" }),
        enemyTemplateCode: text("enemy_template_code")
            .notNull()
            .references(() => enemyTemplates.code, { onDelete: "restrict" }),

        slotIndex: integer("slot_index").notNull(), // Position 0 to 5 in battle
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("enemy_fleet_members_party_slot_unique_idx").on(t.enemyFleetCode, t.slotIndex),
        check("enemy_fleet_members_slot_index_bounds_chk", sql`${t.slotIndex} between 0 and 5`),
    ]
);


//I intend on having some enemy units convertible to the player's side.
//These units are extremely powerful but come at a cost. They cannot be improved. They cannot level up.
//They are extremely resource heavy.
//Only equipment can be leveled up and they require duplicate equipment.