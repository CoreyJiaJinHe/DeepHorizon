import {
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    primaryKey,
    serial,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const shipClassEnum = pgEnum("ship_class", [
    "coastal",
    "destroyer",
    "light_cruiser",
    "heavy_cruiser",
    "aircraft_carrier",
    "battleship",
    "auxiliary",
]);

export const shipSpeedEnum = pgEnum("ship_speed", [
    "fastest",
    "fast",
    "slow",
    "slowest",
]);

export const shipRangeEnum = pgEnum("ship_range", [
    "short",
    "medium",
    "long",
    "very_long",
]);

// Class-level slot bounds used by validation logic.
// Rules:
// coastal: 1-3
// destroyer: 2-4
// auxiliary: 2-4,
// light_cruiser: 3-5
// heavy_cruiser / aircraft_carrier / battleship: 4-6
export const shipClassSlotRules = pgTable(
    "ship_class_slot_rules",
    {
        shipClass: shipClassEnum("ship_class").primaryKey(),
        minSlots: integer("min_slots").notNull(),
        maxSlots: integer("max_slots").notNull(),
    },
    (t) => ({
        minBounds: check("ship_class_slot_rules_min_slots_bounds_chk", sql`${t.minSlots} between 1 and 6`),
        maxBounds: check("ship_class_slot_rules_max_slots_bounds_chk", sql`${t.maxSlots} between 1 and 6`),
        minLeMax: check("ship_class_slot_rules_min_le_max_chk", sql`${t.minSlots} <= ${t.maxSlots}`),
    })
);

export const shipStatKeyEnum = pgEnum("ship_stat_key", [
    "firepower",
    "torpedo",
    "aa",
    "armor",
    "evasion",
    "asw",
    "los",
    "luck",
]);

export const shipTemplates = pgTable(
    "ship_templates",
    {
        id: serial("id").primaryKey(),
        code: text("code").notNull(),
        name: text("name").notNull(),
        description: text("description").notNull(),
        rarity: integer("rarity").notNull(),
        shipClass: shipClassEnum("ship_class")
            .notNull()
            .references(() => shipClassSlotRules.shipClass, { onDelete: "restrict" }),
        firepower: integer("firepower").notNull(),
        torpedo: integer("torpedo").notNull(),
        aa: integer("aa").notNull(),
        armor: integer("armor").notNull(),
        hp: integer("hp").notNull(),
        evasion: integer("evasion").notNull(),
        airplaneCount: integer("airplane_count").notNull().default(0),
        asw: integer("asw").notNull(),
        speed: shipSpeedEnum("speed").notNull(),
        los: integer("los").notNull(),
        range: shipRangeEnum("range").notNull(),
        luck: integer("luck").notNull(),
        weight: integer("weight").notNull(),
        slotCount: integer("slot_count").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        codeUnique: uniqueIndex("ship_templates_code_idx").on(t.code),
        classIdx: index("ship_templates_ship_class_idx").on(t.shipClass),
        rarityBounds: check("ship_templates_rarity_bounds_chk", sql`${t.rarity} between 1 and 6`),
        firepowerNonNegative: check("ship_templates_firepower_non_negative_chk", sql`${t.firepower} >= 0`),
        torpedoNonNegative: check("ship_templates_torpedo_non_negative_chk", sql`${t.torpedo} >= 0`),
        aaNonNegative: check("ship_templates_aa_non_negative_chk", sql`${t.aa} >= 0`),
        armorNonNegative: check("ship_templates_armor_non_negative_chk", sql`${t.armor} >= 0`),
        hpPositive: check("ship_templates_hp_positive_chk", sql`${t.hp} > 0`),
        evasionNonNegative: check("ship_templates_evasion_non_negative_chk", sql`${t.evasion} >= 0`),
        airplaneCountNonNegative: check("ship_templates_airplane_count_non_negative_chk", sql`${t.airplaneCount} >= 0`),
        aswNonNegative: check("ship_templates_asw_non_negative_chk", sql`${t.asw} >= 0`),
        losNonNegative: check("ship_templates_los_non_negative_chk", sql`${t.los} >= 0`),
        luckNonNegative: check("ship_templates_luck_non_negative_chk", sql`${t.luck} >= 0`),
        weightPositive: check("ship_templates_weight_positive_chk", sql`${t.weight} > 0`),
        slotCountBounds: check("ship_templates_slot_count_bounds_chk", sql`${t.slotCount} between 1 and 6`),
    })
);

// One row per slot on a ship template.
// unlockLevel controls locked/unlocked behavior at runtime:
// unlockLevel = 1 means immediately usable.
// unlockLevel > 1 means locked until the unit reaches that level.
export const shipTemplateEquipmentSlots = pgTable(
    "ship_template_equipment_slots",
    {
        shipTemplateId: integer("ship_template_id")
            .notNull()
            .references(() => shipTemplates.id, { onDelete: "cascade" }),
        slotIndex: integer("slot_index").notNull(),
        unlockLevel: integer("unlock_level").notNull().default(1),
    },
    (t) => ({
        pk: primaryKey({ columns: [t.shipTemplateId, t.slotIndex] }),
        slotIndexBounds: check(
            "ship_template_equipment_slots_slot_index_bounds_chk",
            sql`${t.slotIndex} between 0 and 5`
        ),
        unlockLevelBounds: check(
            "ship_template_equipment_slots_unlock_level_bounds_chk",
            sql`${t.unlockLevel} >= 1`
        ),
    })
);
