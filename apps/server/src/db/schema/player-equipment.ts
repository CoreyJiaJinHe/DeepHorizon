import { sql } from "drizzle-orm";
import {
    boolean,
    check,
    index,
    integer,
    pgTable,
    serial,
    timestamp,
} from "drizzle-orm/pg-core";

import { equipmentTemplates } from "./equipment";
import { users } from "./users";

// Player-owned equipment instances copied from templates.
// upgradeLevel tracks modernization/refit progression for this specific item instance.
export const playerEquipment = pgTable(
    "player_equipment",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        equipmentTemplateId: integer("equipment_template_id")
            .notNull()
            .references(() => equipmentTemplates.id, { onDelete: "restrict" }),
        upgradeLevel: integer("upgrade_level").notNull().default(0),
        isLocked: boolean("is_locked").notNull().default(false),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userIdx: index("player_equipment_user_id_idx").on(t.userId),
        templateIdx: index("player_equipment_template_id_idx").on(t.equipmentTemplateId),
        upgradeLevelBounds: check(
            "player_equipment_upgrade_level_bounds_chk",
            sql`${t.upgradeLevel} between 0 and 10`
        ),
    })
);
