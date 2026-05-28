import {
    index,
    integer,
    jsonb,
    pgTable,
    serial,
    text,
    timestamp,
} from "drizzle-orm/pg-core";
import { users } from "./users";

// Append-only audit trail for economy-impacting actions.
export const auditEvents = pgTable(
    "audit_events",
    {
        id: serial("id").primaryKey(),
        userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
        action: text("action").notNull(),
        source: text("source").notNull(),
        entityType: text("entity_type"),
        entityId: text("entity_id"),
        idempotencyKey: text("idempotency_key"),
        metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => ({
        userIdx: index("audit_events_user_id_idx").on(t.userId),
        actionIdx: index("audit_events_action_idx").on(t.action),
        sourceIdx: index("audit_events_source_idx").on(t.source),
        createdAtIdx: index("audit_events_created_at_idx").on(t.createdAt),
        idempotencyKeyIdx: index("audit_events_idempotency_key_idx").on(t.idempotencyKey),
    })
);
