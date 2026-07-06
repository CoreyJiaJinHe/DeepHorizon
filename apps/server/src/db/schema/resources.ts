import {
    check,
    integer,
    pgEnum,
    pgTable,
    serial,
    timestamp,
    uniqueIndex,
    unique
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";
import { CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES } from "@deephorizon/shared"
// export const CORE_RESOURCES = ["fuel", "ammo", "steel", "bauxite", "rare_earths"] as const;

// export const SECONDARY_CORE_RESOURCES = [
//   "instant_repair",
//   "instant_construction",
//   "development_material",
//   "improvement_material",
// ] as const;

// export const OTHER_RESOURCES = [
//   "medals",
//   "advanced_material",
//   "premium_material",
//   "blueprints",
//   "action_report",
//   "skilled_crew",
//   "skilled_air_crew",
//   "skilled_engineer",
//   "catapult",
//   "prototype_gun_equipment",
//   "advanced_gun_material",
//   "prototype_aviation_equipment",
//   "advanced_aviation_material",
//   "prototype_engine",
//   "advanced_engine_material",
//   "prototype_rocket",
//   "advanced_rocket_material",
//   "prototype_armaments",
//   "advanced_armament_material",
//   "hangar_expansion_material",
//   "slot_expansion_material",
// ] as const;

// 2. Safely spread them into your Drizzle enums
export const coreResourceTypes = pgEnum("core_resource_types", CORE_RESOURCES);

export const secondaryCoreResourceTypes = pgEnum(
  "secondary_core_resource_types",
  SECONDARY_CORE_RESOURCES
);

export const resourceTypes = pgEnum("resource_types", [
  ...CORE_RESOURCES,
  ...SECONDARY_CORE_RESOURCES,
  ...OTHER_RESOURCES,
]);


export const playerResources = pgTable(
    "player_resources",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        resourceType: resourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userResourceIdx: unique("player_resources_user_id_resource_type").on(t.userId, t.resourceType),
        amountBounds: check("player_resources_amount_bounds_chk", sql`${t.amount} >= 0`),
    })
);