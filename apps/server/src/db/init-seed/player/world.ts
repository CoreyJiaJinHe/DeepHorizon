


import { ensureUser, syncColumnsOnConflict , seedUsers} from "../utils";
import {
    playerWorldProgression,
    worldTemplates,
    worldStages,
} from "../../schema";
import { db } from "../../client"
import { eq, and } from "drizzle-orm"





export async function seedWorldProgression() {
    const seededUser = await seedUsers()

    const world = await db.query.worldTemplates.findFirst({
        where: eq(worldTemplates.name, "Nansei Patrol Area"),
    });

    if (!world) {
        throw new Error("Seed world template missing: Nansei Patrol Area");
    }
    const stage11 = await db.query.worldStages.findFirst({
        where: and(
            eq(worldStages.worldTemplateId, world.id),
            eq(worldStages.id, 1)
        ),
    });

    if (!stage11) {
        throw new Error("Seed world stage missing: Nansei Patrol Area 1-1");
    }
    // Ensure the seeded account has baseline world progression.
    await db.insert(playerWorldProgression).values({
        userId: seededUser.id,
        worldTemplateId: world.id,
        worldStageId: stage11.id,
        currentPhase: 1,
        phaseClearCount: 0,
        clearCount: 0,
        isCleared: false,
    }).onConflictDoNothing();
}