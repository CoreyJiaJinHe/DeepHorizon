
import { eq, and, } from "drizzle-orm";
import { db } from "../client";
import {
    auditEvents,
} from "../schema";

import {seedUsers} from "./seed-index"

export async function seedAudit(){
    const seededUser = await seedUsers()
    const existingAuditEvent = await db.query.auditEvents.findFirst({
        where: and(
            eq(auditEvents.userId, seededUser.id),
            eq(auditEvents.action, "seed_setup")
        ),
    });

    if (!existingAuditEvent) {
        await db.insert(auditEvents).values({
            userId: seededUser.id,
            action: "seed_setup",
            source: "seed",
            entityType: "user",
            entityId: String(seededUser.id),
            idempotencyKey: `seed_audit_${seededUser.id}`,
            metadata: { initialized: true },
        });
    }
}