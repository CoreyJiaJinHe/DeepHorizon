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


// export const CORE_RESOURCE_TYPES = ["fuel", "ammo", "steel", "bauxite"] as const;
export const coreResourceTypes = pgEnum ("core_resource_types",[
    "fuel",
    "ammo",
    "steel",
    "bauxite",
])
export const secondaryCoreResourceTypes = pgEnum ("secondary_core_resource_types",[
    "instant_repair",
    "instant_construction",

    "development_material",
    "improvement_material",
])
export const resourceTypes = pgEnum("resource_types", [
    "fuel",
    "ammo",
    "steel",
    "bauxite",

    "instant_repair",
    "instant_construction",

    "development_material",
    "improvement_material",

    "medals",

    "advanced_material",
    "premium_material",

    "blueprints",
    "skilled_crew",
    "catapult",
    "prototype_gun_equipment",
    "prototype_aerial_equipment",
    "prototype_engine",
    "prototype_rocket",
    "prototype_armaments",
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