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

import {equipmentTemplates, } from "./equipment"

import {
    nationalityEnum, 
    templateTypeEnum, 
    shipTypeEnum, 
    shipRangeEnum, 
    shipSpeedEnum, 
    equipmentTagEnum
} from "./enums"

// export const templateTypeEnum = pgEnum("template_type", 
//     ["friendly", 
//     "abyssal_unit"]);

// export const shipTypeEnum = pgEnum("ship_type", [
//     // --- Age of Steam / Ironclad Era ---
//     "ironclad",
//     "protected_cruiser",
//     "torpedo_boat",
    
//     // --- World Wars / Dreadnought Era ---
    
//     "coastal",
//     "destroyer",
//     "destroyer_escort",
//     "light_cruiser",
//     "heavy_cruiser",
//     "battlecruiser",
//     "battleship",
//     "aircraft_carrier",
//     "submarine",
    
//     // --- Modern Era ---
//     "corvette",
//     "frigate",
//     "guided_missile_destroyer",
//     "guided_missile_cruiser",
//     "nuclear_submarine",
    
//     // --- General ---
//     "auxiliary"
// ]);

// export const shipSpeedEnum = pgEnum("ship_speed", [
//     "slowest",
//     "slow",
//     "fast",
//     "fastest",
// ]);

// export const shipRangeEnum = pgEnum("ship_range", [
//     "shortest",
//     "short",
//     "medium",
//     "long",
//     "very_long",
//     "super_long",
// ]);

// Class-level slot bounds used by validation logic.
// Rules:
// coastal: 1-3
// destroyer: 2-4
// auxiliary: 2-4,
// light_cruiser: 3-5
// heavy_cruiser / aircraft_carrier / battleship: 4-6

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
        id: serial("id").unique(),
        templateType: templateTypeEnum("template_type").notNull().default("friendly"),

        code: text("code").notNull().primaryKey(),
        //Code should be nationality_clean_name_launch_year. 

        name: text("name").notNull(),

        // The historical launch or commission year to break name ties cleanly
        launchYear: integer("launch_year"),

        description: text("description").notNull(),

        rarity: integer("rarity").notNull(),
        shipType: shipTypeEnum("ship_type")
            .notNull(),
            // .references(() => shipTypeSlotRules.shipType, { onDelete: "restrict" }),

        shipClass: text("ship_class"),
        nationality: nationalityEnum("nationality"),
        tier: integer("tier").notNull().default(1),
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

        // Runtime effective cap scales with limit break count.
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
        weight: integer("weight").default(0),
        slotCount: integer("slot_count").notNull(),

        // --- ENEMY-SPECIFIC DATA (Nullable for Players) ---
        //baseExpWorth: integer("base_exp_worth").default(0),

        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        // uniqueIndex("ship_templates_code_idx").on(t.code),
        index("ship_templates_ship_type_idx").on(t.shipType),
        index("ship_templates_template_type_idx").on(t.templateType),

        // 1. INTEGRITY CONSTRAINT: Enforce fields based on templateType
        check(
            "ship_templates_type_fields_chk",
            sql`(${t.templateType} = 'friendly' AND 
                  ${t.shipClass} IS NOT NULL AND 
                  ${t.nationality} IS NOT NULL AND 
                  ${t.weight} IS NOT NULL AND
                  ${t.launchYear} IS NOT NULL) OR 
                (${t.templateType} = 'abyssal_unit')`
        ),
        check("ship_templates_launch_year_bounds_chk", sql`${t.launchYear} between 1800 and 2100`),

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
        check("ship_templates_weight_non_negative_chk", sql`${t.weight} >= 0`),
        check("ship_templates_slot_count_bounds_chk", sql`${t.slotCount} between 1 and 6`),
    ]
);

// In the Archive / Codex / Deck Builder: Display ${ship.name} (${ship.launchYear}) 
//("Akagi (1925)") so players can easily tell their collection items apart.

// One row per slot on a ship template.
export const shipTemplateEquipmentSlots = pgTable(
    "ship_template_equipment_slots",
    {
        shipTemplateCode: text("ship_template_code")
            .notNull()
            .references(() => shipTemplates.code, { onDelete: "cascade" }),
        slotIndex: integer("slot_index").notNull(),
        planesAllocated: integer("planes_allocated").notNull().default(0),
        defaultEquipmentTemplateCode: text("default_equipment_template_code")
            .references(() => equipmentTemplates.code, { onDelete: "restrict" }),
    },
    (t) => [
        primaryKey({ columns: [t.shipTemplateCode, t.slotIndex] }),
        check(
            "ship_template_equipment_slots_slot_index_bounds_chk",
            sql`${t.slotIndex} between 0 and 5`
        ),
    ]
);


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

//I need to revisit this. Our seed-ship.ts works and inserts tiers, but we do not touch this table.
// export const shipEvolution = pgTable(
//     "ship_evolution",
//     {
//         id: serial("id").primaryKey(),
//         fromTemplateCode: text("from_template_code")
//             .notNull()
//             .references(() => shipTemplates.code, { onDelete: "cascade" }),
            
//         toTemplateCode: text("to_template_code")
//             .notNull()
//             .references(() => shipTemplates.code, { onDelete: "cascade" }),
        
//         requiredShipLevel: integer("required_ship_level").notNull().default(1),
//     },
//     (t) => [
//         uniqueIndex("ship_evolution_path_idx").on(t.fromTemplateCode, t.toTemplateCode),
//         check("ship_evolution_level_positive_chk", sql`${t.requiredShipLevel} > 0`),
//     ]
// );

// export const shipEvolutionUpgradeCosts = pgTable(
//     "ship_evolution_upgrade_costs",
//     {
//         shipEvolutionId: integer("ship_evolution_id")
//             .notNull()
//             .references(() => shipEvolution.id, { onDelete: "cascade" }),
//         resourceType: resourceTypes("resource_type").notNull(),
//         amount: integer("amount").notNull(),
//     },
//     (t) => [
//         // Composite PK: An evolution path can require multiple different resources, but only one entry per resource type
//         primaryKey({ columns: [t.shipEvolutionId, t.resourceType] }),
        
//         check(
//             "ship_evolution_upgrade_costs_amount_positive_chk",
//             sql`${t.amount} > 0`
//         ),
//     ]
// );

import { resourceTypes } from "./resources";
// =========================================================================
// SYSTEM A: THE CLASS PROGRESSION MATRIX (Saves hundreds of Fletcher rows)
// =========================================================================
export const classEvolutionRules = pgTable(
    "class_evolution_rules",
    {
        id: serial("id").primaryKey(),
        shipClass: text("ship_class").notNull(), 
        fromTier: integer("from_tier").notNull(),
        toTier: integer("to_tier").notNull(),
        requiredShipLevel: integer("required_ship_level").notNull().default(1),

        toSuffix: text("to_suffix").notNull(),
        toLaunchYearFallback: integer("to_launch_year_fallback").notNull(),
    },
    (t) => [
        uniqueIndex("class_tier_idx").on(t.shipClass, t.fromTier, t.toTier)
    ]
);

export const classEvolutionCosts = pgTable(
    "class_evolution_costs",
    {
        id: serial("id").primaryKey(),
        ruleId: integer("rule_id").notNull().references(() => classEvolutionRules.id, { onDelete: "cascade" }),
        resourceType: resourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull(),
    }
);

// =========================================================================
// SYSTEM B: THE TEMPLATE EXCEPTION GRAPH (Precision Mutations / Overrides)
// =========================================================================
export const templateEvolutionRules = pgTable(
    "template_evolution_rules",
    {
        id: serial("id").primaryKey(),
        fromTemplateCode: text("from_template_code").notNull().references(() => shipTemplates.code, { onDelete: "cascade" }),
        toTemplateCode: text("to_template_code").notNull().references(() => shipTemplates.code, { onDelete: "cascade" }),
        requiredShipLevel: integer("required_ship_level").notNull().default(1),
    },
    (t) => [
        uniqueIndex("template_link_idx").on(t.fromTemplateCode, t.toTemplateCode)
    ]
);

export const templateEvolutionCosts = pgTable(
    "template_evolution_costs",
    {
        id: serial("id").primaryKey(),
        ruleId: integer("rule_id").notNull().references(() => templateEvolutionRules.id, { onDelete: "cascade" }),
        resourceType: resourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull(),
    }
);




export const shipEquipmentRestrictions = pgTable("ship_equipment_restrictions", {
    id: serial("id").primaryKey(),
    
    // Target Boundary: Apply rule globally to a hull class type...
    shipType: text("ship_type"), // e.g., "submarine", "destroyer", "aircraft_carrier"
    
    // ...OR target an exact specific hull variant override (nullable for global rules)
    shipTemplateCode: text("ship_template_code").references(() => shipTemplates.code, { onDelete: "cascade" }),

    // The Payload Anchor: The exact tag type allowed on this platform
    allowedEquipmentType: equipmentTagEnum("allowed_equipment_type").notNull(), 

    // Optional Granularity: Restrict specific equipment types to specific slots
    // Leave null if the item can go into ANY available slot on the vessel
    slotIndex: integer("slot_index"), 
});