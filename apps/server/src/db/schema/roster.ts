import {
    bigint,
    boolean,
    check,
    foreignKey,
    index,
    integer,
    pgTable,
    serial,
    text,
    timestamp,
    uniqueIndex,
    primaryKey,
    unique
} from "drizzle-orm/pg-core";
import { sql,relations } from "drizzle-orm";
import {shipTemplates} from "./ships";
import {  users } from "./users";

export const rosterEntries= pgTable(
    "roster_entries",
    {
        id: serial("id").primaryKey().notNull(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        playerShipId: integer("player_ship_id").notNull(), // <--- THE NEW PER-USER ID
        shipTemplateCode: text("ship_template_code").notNull().references(() => shipTemplates.code, { onDelete: "restrict" }),
        level: integer("level").notNull().default(1),
        maxLevel: integer("max_level").notNull().default(100),
        limitBreakCount: integer("limit_break_count").notNull().default(0),
        currentExp: bigint("current_exp", { mode: "bigint" }).notNull().default(sql`0`),
        totalExp: bigint("total_exp", { mode: "bigint" }).notNull().default(sql`0`),
        luckBonusFromDuplicates: integer("luck_bonus_from_duplicates").notNull().default(0),

        
        currentFirepower: integer("current_firepower").notNull().default(0),
        currentTorpedo: integer("current_torpedo").notNull().default(0),
        currentAa: integer("current_aa").notNull().default(0),
        currentArmor: integer("current_armor").notNull().default(0),
        currentEvasion: integer("current_evasion").notNull().default(0),
        currentAsw: integer("current_asw").notNull().default(0),
        currentLos: integer("current_los").notNull().default(0),
        currentLuck: integer("current_luck").notNull().default(0),

        //This is the value increase that it gets through duplicate consumption.
        //Meaning, we take the value from shipTemplates and ensure that this value never goes above it
        bonusCapHP: integer("bonus_cap_hp").notNull().default(0),
        // Pre-calculated effective ship max HP (excluding equipment bonuses):
        // Math.round(shipTemplate.maxHp * (1 + (0.1 * rosterEntry.limitBreakCount))) + rosterEntry.bonusCapHP
        // Must be kept in sync whenever limitBreakCount or bonusCapHP changes.
        // This does mean that effectiveHP and effectiveMaxHP increases during runtime sorties.
        maxHp: integer("max_hp").notNull(),
        currentHp: integer("current_hp").notNull(),
        currentFuel: integer("current_fuel").notNull().default(0),
        currentAmmo: integer("current_ammo").notNull().default(0),

        currentAircraftCount: integer("current_aircraft_count").notNull().default(0),
        maxAircraftCount: integer("max_aircraft_count").notNull().default(0),

        extraSlotsAdded: integer("extra_slots_added").notNull().default(0),

        currentMorale: integer("current_morale").notNull().default(49),
        isLocked: boolean("is_locked").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        // primaryKey({name: "roster_entries_id_pk", columns: [t.id] }),
        unique("roster_entries_user_ship_id_unique_idx").on(t.userId, t.playerShipId),
        
        check("roster_entries_level_positive_chk", sql`${t.level} >= 1`),
        check("roster_entries_max_level_bounds_chk", sql`${t.maxLevel} between 1 and 150`),
        check("roster_entries_limit_break_count_bounds_chk", sql`${t.limitBreakCount} between 0 and 5`),
        check("roster_entries_current_exp_non_negative_chk", sql`${t.currentExp} >= 0`),
        check("roster_entries_total_exp_non_negative_chk", sql`${t.totalExp} >= 0`),
        check("roster_entries_current_exp_le_total_exp_chk", sql`${t.currentExp} <= ${t.totalExp}`),
        check("roster_entries_luck_bonus_non_negative_chk", sql`${t.luckBonusFromDuplicates} >= 0`),
        check("roster_entries_current_firepower_non_negative_chk", sql`${t.currentFirepower} >= 0`),
        check("roster_entries_current_torpedo_non_negative_chk", sql`${t.currentTorpedo} >= 0`),
        check("roster_entries_current_aa_non_negative_chk", sql`${t.currentAa} >= 0`),
        check("roster_entries_current_armor_non_negative_chk", sql`${t.currentArmor} >= 0`),
        check("roster_entries_current_evasion_non_negative_chk", sql`${t.currentEvasion} >= 0`),
        check("roster_entries_current_asw_non_negative_chk", sql`${t.currentAsw} >= 0`),
        check("roster_entries_current_los_non_negative_chk", sql`${t.currentLos} >= 0`),
        check("roster_entries_current_luck_non_negative_chk", sql`${t.currentLuck} >= 0`),
        check("roster_entries_max_level_limit_break_consistency_chk", sql`${t.maxLevel} = 100 + (${t.limitBreakCount} * 10)`),
        check("roster_entries_max_hp_positive_chk", sql`${t.maxHp} > 0`),
        check("roster_entries_current_hp_bounds_chk", sql`${t.currentHp} >= 0 AND ${t.currentHp} <= ${t.maxHp}`),
        check("roster_entries_current_fuel_non_negative_chk", sql`${t.currentFuel} >= 0`),
        check("roster_entries_current_ammo_non_negative_chk", sql`${t.currentAmmo} >= 0`),
        check("roster_entries_current_aircraft_count_non_negative_chk", sql`${t.currentAircraftCount} >= 0`),
        check("roster_entries_morale_bounds_chk", sql`${t.currentMorale} between 0 and 100`),

        // Ensures the rare slot expansion item can only be used up to twice per ship
        check("roster_entries_extra_slots_bounds_chk", sql`${t.extraSlotsAdded} between 0 and 2`),
        //Guarantees max aircraft capacity can never accidentally drop below zero
        check("roster_entries_max_aircraft_count_non_negative_chk", sql`${t.maxAircraftCount} >= 0`),
    ]
);

// Limit break consumption event stream.
// Kept separate from luck growth events to enforce mechanic separation.
export const shipLimitBreakEvents = pgTable(
    "ship_limit_break_events",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        rosterEntryId: integer("roster_entry_id")
            .notNull()
            .references(() => rosterEntries.id, { onDelete: "cascade" }),
        consumedShipTemplateCode: text("consumed_ship_template_code").notNull(),
        consumedRosterEntryId: integer("consumed_roster_entry_id"),
        previousLimitBreakCount: integer("previous_limit_break_count").notNull(),
        newLimitBreakCount: integer("new_limit_break_count").notNull(),
        previousMaxLevel: integer("previous_max_level").notNull(),
        newMaxLevel: integer("new_max_level").notNull(),
        idempotencyKey: text("idempotency_key"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        foreignKey({
            name: "slbe_cons_ship_fk",
            columns: [t.consumedShipTemplateCode],
            foreignColumns: [shipTemplates.code],
        }).onDelete("restrict"),
        foreignKey({
            name: "slbe_cons_roster_fk",
            columns: [t.consumedRosterEntryId],
            foreignColumns: [rosterEntries.id],
        }).onDelete("set null"),
        index("ship_limit_break_events_user_id_idx").on(t.userId),
        index("ship_limit_break_events_roster_entry_id_idx").on(t.rosterEntryId),
        index("ship_limit_break_events_created_at_idx").on(t.createdAt),
        check("ship_limit_break_events_prev_bounds_chk", sql`${t.previousLimitBreakCount} between 0 and 5`),
        check("ship_limit_break_events_new_bounds_chk", sql`${t.newLimitBreakCount} between 0 and 5`),
        check(
            "ship_limit_break_events_increment_step_chk",
            sql`${t.newLimitBreakCount} = ${t.previousLimitBreakCount} + 1`
        ),
        check("ship_limit_break_events_prev_max_level_bounds_chk", sql`${t.previousMaxLevel} between 100 and 150`),
        check("ship_limit_break_events_new_max_level_bounds_chk", sql`${t.newMaxLevel} between 100 and 150`),
        check(
            "ship_limit_break_events_max_level_step_chk",
            sql`${t.newMaxLevel} = ${t.previousMaxLevel} + 10`
        ),
    ]
);

// Luck growth consumption event stream.
// Kept separate from limit break events to enforce mechanic separation.
export const shipLuckGrowthEvents = pgTable(
    "ship_luck_growth_events",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        rosterEntryId: integer("roster_entry_id")
            .notNull()
            .references(() => rosterEntries.id, { onDelete: "cascade" }),
        consumedShipTemplateCode: text("consumed_ship_template_code").notNull(),
        consumedRosterEntryId: integer("consumed_roster_entry_id"),
        previousLuckBonus: integer("previous_luck_bonus").notNull(),
        newLuckBonus: integer("new_luck_bonus").notNull(),
        idempotencyKey: text("idempotency_key"),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
        foreignKey({
            name: "slge_cons_ship_fk",
            columns: [t.consumedShipTemplateCode],
            foreignColumns: [shipTemplates.code],
        }).onDelete("restrict"),
        foreignKey({
            name: "slge_cons_roster_fk",
            columns: [t.consumedRosterEntryId],
            foreignColumns: [rosterEntries.id],
        }).onDelete("set null"),
        index("ship_luck_growth_events_user_id_idx").on(t.userId),
        index("ship_luck_growth_events_roster_entry_id_idx").on(t.rosterEntryId),
        index("ship_luck_growth_events_created_at_idx").on(t.createdAt),
        check("ship_luck_growth_events_prev_non_negative_chk", sql`${t.previousLuckBonus} >= 0`),
        check("ship_luck_growth_events_new_non_negative_chk", sql`${t.newLuckBonus} >= 0`),
        check(
            "ship_luck_growth_events_increment_step_chk",
            sql`${t.newLuckBonus} > ${t.previousLuckBonus}`
        ),
    ]
);
