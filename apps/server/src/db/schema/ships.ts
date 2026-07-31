import {
    bigint,
    boolean,
    check,
    index,
    integer,
    jsonb,
    pgEnum,
    pgTable,
    primaryKey,
    serial,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { equipmentTemplates } from "./equipment";
import {
    equipmentTagEnum,
    nationalityEnum,
    shipRangeEnum,
    shipSpeedEnum,
    shipTypeEnum,
    templateTypeEnum,
    allResourceTypes as ResourceTypes
} from "./enums";



// export const shipStatKeyEnum = pgEnum("ship_stat_key", [
//     "firepower",
//     "torpedo",
//     "aa",
//     "armor",
//     "evasion",
//     "asw",
//     "los",
//     "luck",
// ]);

export const shipTemplates = pgTable(
    "ship_templates",
    {
        id: serial("id").unique(),
        templateType: templateTypeEnum("template_type").notNull().default("friendly"),

        code: text("code").notNull().primaryKey(),
        // Code should be nationality_clean_name_launch_year. 

        name: text("name").notNull(),

        // The historical launch or commission year to break name ties cleanly
        launchYear: integer("launch_year"),

        description: text("description").notNull(),

        rarity: integer("rarity").notNull(),
        shipType: shipTypeEnum("ship_type").notNull(),

        shipClass: text("ship_class"),
        isBaseForm: boolean("is_base_form").notNull().default(true),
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
        // capHP: integer("cap_hp").notNull().default(0),
        maxBonusCapHP: integer("max_bonus_cap_hp").notNull().default(0),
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

        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        index("ship_templates_ship_type_idx").on(t.shipType),
        index("ship_templates_template_type_idx").on(t.templateType),

        // INTEGRITY CONSTRAINT: Enforce fields based on templateType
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
            .references(() => equipmentTemplates.code, { onDelete: "set null" }),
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

// =========================================================================
// SYSTEM A: THE CLASS PROGRESSION MATRIX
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

        // Map of resource type to required amount, e.g. { "steel": 1000, "blueprint": 2 }
        costs: jsonb("costs")
            .$type<Partial<Record<typeof ResourceTypes.enumValues[number], number>>>()
            .notNull()
            .default({}),
    },
    (t) => [
        uniqueIndex("class_tier_idx").on(t.shipClass, t.fromTier, t.toTier)
    ]
);

// =========================================================================
// SYSTEM B: THE TEMPLATE EXCEPTION GRAPH
// =========================================================================
export const templateEvolutionRules = pgTable(
    "template_evolution_rules",
    {
        id: serial("id").primaryKey(),
        fromTemplateCode: text("from_template_code")
            .notNull()
            .references(() => shipTemplates.code, { onDelete: "cascade" }),
        toTemplateCode: text("to_template_code")
            .notNull()
            .references(() => shipTemplates.code, { onDelete: "cascade" }),
        requiredShipLevel: integer("required_ship_level").notNull().default(1),

        // Map of resource type to required amount, e.g. { "steel": 1500, "blueprint": 5 }
        costs: jsonb("costs")
            .$type<Partial<Record<typeof ResourceTypes.enumValues[number], number>>>()
            .notNull()
            .default({}),
    },
    (t) => [
        uniqueIndex("template_link_idx").on(t.fromTemplateCode, t.toTemplateCode)
    ]
);

export const shipEquipmentRestrictions = pgTable("ship_equipment_restrictions", {
    id: serial("id").primaryKey(),

    // Target Boundary: Apply rule globally to a hull class type...
    shipType: shipTypeEnum("ship_type"),

    // ...OR target an exact specific hull variant override
    shipTemplateCode: text("ship_template_code").references(() => shipTemplates.code, { onDelete: "cascade" }),

    // The Payload Anchor: The exact tag type allowed on this platform
    allowedEquipmentType: equipmentTagEnum("allowed_equipment_type").notNull(),

    // Optional Granularity: Restrict specific equipment types to specific slots
    slotIndex: integer("slot_index"),
});

// export const shipTemplates = pgTable(
//     "ship_templates",
//     {
//         id: serial("id").unique(),
//         templateType: templateTypeEnum("template_type").notNull().default("friendly"),

//         code: text("code").notNull().primaryKey(),
//         //Code should be nationality_clean_name_launch_year. 

//         name: text("name").notNull(),

//         // The historical launch or commission year to break name ties cleanly
//         launchYear: integer("launch_year"),

//         description: text("description").notNull(),

//         rarity: integer("rarity").notNull(),
//         shipType: shipTypeEnum("ship_type")
//             .notNull(),

//         shipClass: text("ship_class"),
//         isBaseForm: boolean("is_base_form").notNull().default(true),
//         nationality: nationalityEnum("nationality"),
//         tier: integer("tier").notNull().default(1),
//         firepower: integer("firepower").notNull(),
//         torpedo: integer("torpedo").notNull(),
//         aa: integer("aa").notNull(),
//         armor: integer("armor").notNull(),
//         hp: integer("hp").notNull(),
//         evasion: integer("evasion").notNull(),
//         airplaneCount: integer("airplane_count").notNull().default(0),
//         asw: integer("asw").notNull(),
//         speed: shipSpeedEnum("speed").notNull(),
//         los: integer("los").notNull(),
//         range: shipRangeEnum("range").notNull(),
//         luck: integer("luck").notNull(),

//         // Runtime effective cap scales with limit break count.
//         capFirepower: integer("cap_firepower").notNull().default(0),
//         capTorpedo: integer("cap_torpedo").notNull().default(0),
//         capAA: integer("cap_aa").notNull().default(0),
//         capArmor: integer("cap_armor").notNull().default(0),
//         capEvasion: integer("cap_evasion").notNull().default(0),
//         capASW: integer("cap_asw").notNull().default(0),
//         capLOS: integer("cap_los").notNull().default(0),
//         capLuck: integer("cap_luck").notNull().default(0),

//         totalFuel: integer("total_fuel").notNull().default(0),
//         totalAmmo: integer("total_ammo").notNull().default(0),
//         weight: integer("weight").default(0),
//         slotCount: integer("slot_count").notNull(),

//         createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
//     },
//     (t) => [
//         // uniqueIndex("ship_templates_code_idx").on(t.code),
//         index("ship_templates_ship_type_idx").on(t.shipType),
//         index("ship_templates_template_type_idx").on(t.templateType),

//         // 1. INTEGRITY CONSTRAINT: Enforce fields based on templateType
//         check(
//             "ship_templates_type_fields_chk",
//             sql`(${t.templateType} = 'friendly' AND 
//                   ${t.shipClass} IS NOT NULL AND 
//                   ${t.nationality} IS NOT NULL AND 
//                   ${t.weight} IS NOT NULL AND
//                   ${t.launchYear} IS NOT NULL) OR 
//                 (${t.templateType} = 'abyssal_unit')`
//         ),
//         check("ship_templates_launch_year_bounds_chk", sql`${t.launchYear} between 1800 and 2100`),

//         check("ship_templates_rarity_bounds_chk", sql`${t.rarity} between 1 and 6`),
//         check("ship_templates_firepower_non_negative_chk", sql`${t.firepower} >= 0`),
//         check("ship_templates_torpedo_non_negative_chk", sql`${t.torpedo} >= 0`),
//         check("ship_templates_aa_non_negative_chk", sql`${t.aa} >= 0`),
//         check("ship_templates_armor_non_negative_chk", sql`${t.armor} >= 0`),
//         check("ship_templates_hp_positive_chk", sql`${t.hp} > 0`),
//         check("ship_templates_evasion_non_negative_chk", sql`${t.evasion} >= 0`),
//         check("ship_templates_airplane_count_non_negative_chk", sql`${t.airplaneCount} >= 0`),
//         check("ship_templates_asw_non_negative_chk", sql`${t.asw} >= 0`),
//         check("ship_templates_los_non_negative_chk", sql`${t.los} >= 0`),
//         check("ship_templates_luck_non_negative_chk", sql`${t.luck} >= 0`),

//         check("ship_templates_cap_firepower_non_negative_chk", sql`${t.capFirepower} >= 0`),
//         check("ship_templates_cap_torpedo_non_negative_chk", sql`${t.capTorpedo} >= 0`),
//         check("ship_templates_cap_aa_non_negative_chk", sql`${t.capAA} >= 0`),
//         check("ship_templates_cap_armor_non_negative_chk", sql`${t.capArmor} >= 0`),
//         check("ship_templates_cap_evasion_non_negative_chk", sql`${t.capEvasion} >= 0`),
//         check("ship_templates_cap_asw_non_negative_chk", sql`${t.capASW} >= 0`),
//         check("ship_templates_cap_los_non_negative_chk", sql`${t.capLOS} >= 0`),
//         check("ship_templates_cap_luck_non_negative_chk", sql`${t.capLuck} >= 0`),
    

//         check("ship_templates_total_fuel_non_negative_chk", sql`${t.totalFuel} >= 0`),
//         check("ship_templates_total_ammo_non_negative_chk", sql`${t.totalAmmo} >= 0`),
//         check("ship_templates_weight_non_negative_chk", sql`${t.weight} >= 0`),
//         check("ship_templates_slot_count_bounds_chk", sql`${t.slotCount} between 1 and 6`),
//     ]
// );

// // In the Archive / Codex / Deck Builder: Display ${ship.name} (${ship.launchYear}) 
// //("Akagi (1925)") so players can easily tell their collection items apart.

// // One row per slot on a ship template.
// export const shipTemplateEquipmentSlots = pgTable(
//     "ship_template_equipment_slots",
//     {
//         shipTemplateCode: text("ship_template_code")
//             .notNull()
//             .references(() => shipTemplates.code, { onDelete: "cascade" }),
//         slotIndex: integer("slot_index").notNull(),
//         planesAllocated: integer("planes_allocated").notNull().default(0),
//         defaultEquipmentTemplateCode: text("default_equipment_template_code")
//             .references(() => equipmentTemplates.code, { onDelete: "set null" }),
//     },
//     (t) => [
//         primaryKey({ columns: [t.shipTemplateCode, t.slotIndex] }),
//         check(
//             "ship_template_equipment_slots_slot_index_bounds_chk",
//             sql`${t.slotIndex} between 0 and 5`
//         ),
//     ]
// );


// // Level thresholds for EXP progression from 1..150.
// export const shipLevelExpThresholds = pgTable(
//     "ship_level_exp_thresholds",
//     {
//         level: integer("level").primaryKey(),
//         requiredExpToNext: bigint("required_exp_to_next", { mode: "bigint" }).notNull().default(sql`0`),
//         totalExpToReach: bigint("total_exp_to_reach", { mode: "bigint" }).notNull().default(sql`0`),
//         createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
//     },
//     (t) => [
//         check("ship_level_exp_thresholds_level_bounds_chk", sql`${t.level} between 1 and 150`),
//         check("ship_level_exp_thresholds_required_exp_non_negative_chk", sql`${t.requiredExpToNext} >= 0`),
//         check("ship_level_exp_thresholds_total_exp_non_negative_chk", sql`${t.totalExpToReach} >= 0`),
//         check(
//             "ship_level_exp_thresholds_level_150_terminal_chk",
//             sql`${t.level} <> 150 or ${t.requiredExpToNext} = 0`
//         ),
//     ]
// );

// import { resourceTypes } from "./resources";
// // =========================================================================
// // SYSTEM A: THE CLASS PROGRESSION MATRIX (Saves hundreds of Fletcher rows)
// // =========================================================================
// export const classEvolutionRules = pgTable(
//     "class_evolution_rules",
//     {
//         id: serial("id").primaryKey(),
//         shipClass: text("ship_class").notNull(), 
//         fromTier: integer("from_tier").notNull(),
//         toTier: integer("to_tier").notNull(),
//         requiredShipLevel: integer("required_ship_level").notNull().default(1),

//         toSuffix: text("to_suffix").notNull(),
//         toLaunchYearFallback: integer("to_launch_year_fallback").notNull(),
//     },
//     (t) => [
//         uniqueIndex("class_tier_idx").on(t.shipClass, t.fromTier, t.toTier)
//     ]
// );

// export const classEvolutionCosts = pgTable(
//     "class_evolution_costs",
//     {
//         id: serial("id").primaryKey(),
//         ruleId: integer("rule_id").notNull().references(() => classEvolutionRules.id, { onDelete: "cascade" }),
//         resourceType: resourceTypes("resource_type").notNull(),
//         amount: integer("amount").notNull(),
//     }
// );

// // =========================================================================
// // SYSTEM B: THE TEMPLATE EXCEPTION GRAPH (Precision Mutations / Overrides)
// // =========================================================================
// export const templateEvolutionRules = pgTable(
//     "template_evolution_rules",
//     {
//         id: serial("id").primaryKey(),
//         fromTemplateCode: text("from_template_code").notNull().references(() => shipTemplates.code, { onDelete: "cascade" }),
//         toTemplateCode: text("to_template_code").notNull().references(() => shipTemplates.code, { onDelete: "cascade" }),
//         requiredShipLevel: integer("required_ship_level").notNull().default(1),
//     },
//     (t) => [
//         uniqueIndex("template_link_idx").on(t.fromTemplateCode, t.toTemplateCode)
//     ]
// );

// export const templateEvolutionCosts = pgTable(
//     "template_evolution_costs",
//     {
//         id: serial("id").primaryKey(),
//         ruleId: integer("rule_id").notNull().references(() => templateEvolutionRules.id, { onDelete: "cascade" }),
//         resourceType: resourceTypes("resource_type").notNull(),
//         amount: integer("amount").notNull(),
//     }
// );




// export const shipEquipmentRestrictions = pgTable("ship_equipment_restrictions", {
//     id: serial("id").primaryKey(),
    
//     // Target Boundary: Apply rule globally to a hull class type...
//     shipType: text("ship_type"), // e.g., "submarine", "destroyer", "aircraft_carrier"
    
//     // ...OR target an exact specific hull variant override (nullable for global rules)
//     shipTemplateCode: text("ship_template_code").references(() => shipTemplates.code, { onDelete: "cascade" }),

//     // The Payload Anchor: The exact tag type allowed on this platform
//     allowedEquipmentType: equipmentTagEnum("allowed_equipment_type").notNull(), 

//     // Optional Granularity: Restrict specific equipment types to specific slots
//     // Leave null if the item can go into ANY available slot on the vessel
//     slotIndex: integer("slot_index"), 
// });