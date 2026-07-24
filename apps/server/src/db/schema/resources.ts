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
import { allResourceTypes as ResourceTypes } from "./enums"

// 2. Safely spread them into your Drizzle enums

export const playerResources = pgTable(
    "player_resources",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        resourceType: ResourceTypes("resource_type").notNull(),
        amount: integer("amount").notNull().default(0),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userResourceIdx: unique("player_resources_user_id_resource_type").on(t.userId, t.resourceType),
        amountBounds: check("player_resources_amount_bounds_chk", sql`${t.amount} >= 0`),
    })
);