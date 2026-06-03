import {
    bigint,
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

export const shipTypeEnum = pgEnum("ship_type", [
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


//I am realizing that this might never be used unless I enforce equipment restrictions on the slots.
// export const shipTypeSlotRules = pgTable(
//     "ship_type_slot_rules",
//     {
//         shipType: shipTypeEnum("ship_type").primaryKey(),
//         minSlots: integer("min_slots").notNull(),
//         maxSlots: integer("max_slots").notNull(),
//     },
//     (t) => [
//         check("ship_type_slot_rules_min_slots_bounds_chk", sql`${t.minSlots} between 1 and 6`),
//         check("ship_type_slot_rules_max_slots_bounds_chk", sql`${t.maxSlots} between 1 and 6`),
//         check("ship_type_slot_rules_min_le_max_chk", sql`${t.minSlots} <= ${t.maxSlots}`),
//     ]
// );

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
        shipType: shipTypeEnum("ship_type")
            .notNull(),
            // .references(() => shipTypeSlotRules.shipType, { onDelete: "restrict" }),
        shipClass: text("ship_class").notNull(),
        nationality: text("nationality").notNull(),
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

        capFirepower: integer("cap_firepower").notNull().default(0),
        capTorpedo: integer("cap_torpedo").notNull().default(0),
        capAA: integer("cap_aa").notNull().default(0),
        capArmor: integer("cap_armor").notNull().default(0),
        capEvasion: integer("cap_evasion").notNull().default(0),
        capASW: integer("cap_asw").notNull().default(0),
        capLOS: integer("cap_los").notNull().default(0),
        capLuck: integer("cap_luck").notNull().default(0),

        totalFuel: integer("total_fuel").notNull().default(0),
        totalAmmo: integer("total_ammo").notNull().default(0),
        weight: integer("weight").notNull(),
        slotCount: integer("slot_count").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        uniqueIndex("ship_templates_code_idx").on(t.code),
        index("ship_templates_ship_type_idx").on(t.shipType),
        check("ship_templates_rarity_bounds_chk", sql`${t.rarity} between 1 and 6`),
        check("ship_templates_firepower_non_negative_chk", sql`${t.firepower} >= 0`),
        check("ship_templates_torpedo_non_negative_chk", sql`${t.torpedo} >= 0`),
        check("ship_templates_aa_non_negative_chk", sql`${t.aa} >= 0`),
        check("ship_templates_armor_non_negative_chk", sql`${t.armor} >= 0`),
        check("ship_templates_hp_positive_chk", sql`${t.hp} > 0`),
        check("ship_templates_evasion_non_negative_chk", sql`${t.evasion} >= 0`),
        check("ship_templates_airplane_count_non_negative_chk", sql`${t.airplaneCount} >= 0`),
        check("ship_templates_asw_non_negative_chk", sql`${t.asw} >= 0`),
        check("ship_templates_los_non_negative_chk", sql`${t.los} >= 0`),
        check("ship_templates_luck_non_negative_chk", sql`${t.luck} >= 0`),

        check("ship_templates_cap_firepower_non_negative_chk", sql`${t.capFirepower} >= 0`),
        check("ship_templates_cap_torpedo_non_negative_chk", sql`${t.capTorpedo} >= 0`),
        check("ship_templates_cap_aa_non_negative_chk", sql`${t.capAA} >= 0`),
        check("ship_templates_cap_armor_non_negative_chk", sql`${t.capArmor} >= 0`),
        check("ship_templates_cap_evasion_non_negative_chk", sql`${t.capEvasion} >= 0`),
        check("ship_templates_cap_asw_non_negative_chk", sql`${t.capASW} >= 0`),
        check("ship_templates_cap_los_non_negative_chk", sql`${t.capLOS} >= 0`),
        check("ship_templates_cap_luck_non_negative_chk", sql`${t.capLuck} >= 0`),
    

        check("ship_templates_total_fuel_non_negative_chk", sql`${t.totalFuel} >= 0`),
        check("ship_templates_total_ammo_non_negative_chk", sql`${t.totalAmmo} >= 0`),
        check("ship_templates_weight_positive_chk", sql`${t.weight} > 0`),
        check("ship_templates_slot_count_bounds_chk", sql`${t.slotCount} between 1 and 6`),
    ]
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
        // unlockLevel: integer("unlock_level").notNull().default(1),
    },
    (t) => [
        primaryKey({ columns: [t.shipTemplateId, t.slotIndex] }),
        check(
            "ship_template_equipment_slots_slot_index_bounds_chk",
            sql`${t.slotIndex} between 0 and 5`
        ),
        // check(
        //     "ship_template_equipment_slots_unlock_level_bounds_chk",
        //     sql`${t.unlockLevel} >= 1`
        // ),
    ]
);

// // Base stat caps per ship template and stat key.
// // Runtime effective cap scales with limit break count.
// export const shipTemplateStatCaps = pgTable(
//     "ship_template_stat_caps",
//     {
//         shipTemplateId: integer("ship_template_id")
//             .notNull()
//             .references(() => shipTemplates.id, { onDelete: "cascade" }),
//         statKey: shipStatKeyEnum("stat_key").notNull(),
//         baseCap: integer("base_cap").notNull(),
//         createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
//     },
//     (t) => [
//         primaryKey({ columns: [t.shipTemplateId, t.statKey] }),
//         check("ship_template_stat_caps_base_cap_non_negative_chk", sql`${t.baseCap} >= 0`),
//     ]
// );

// Level thresholds for EXP progression from 1..150.
export const shipLevelExpThresholds = pgTable(
    "ship_level_exp_thresholds",
    {
        level: integer("level").primaryKey(),
        requiredExpToNext: bigint("required_exp_to_next", { mode: "bigint" }).notNull().default(sql`0`),
        totalExpToReach: bigint("total_exp_to_reach", { mode: "bigint" }).notNull().default(sql`0`),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        check("ship_level_exp_thresholds_level_bounds_chk", sql`${t.level} between 1 and 150`),
        check("ship_level_exp_thresholds_required_exp_non_negative_chk", sql`${t.requiredExpToNext} >= 0`),
        check("ship_level_exp_thresholds_total_exp_non_negative_chk", sql`${t.totalExpToReach} >= 0`),
        check(
            "ship_level_exp_thresholds_level_150_terminal_chk",
            sql`${t.level} <> 150 or ${t.requiredExpToNext} = 0`
        ),
    ]
);
