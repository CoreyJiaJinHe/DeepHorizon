


import { ensureUser, syncColumnsOnConflict, seedUsers } from "../utils";
import {
    fleets,
    playerExpeditionRuns,
    expeditionTemplates,
    playerExpeditionRunRewards,
} from "../../schema";
import { db } from "../../client"
import { eq } from "drizzle-orm"


export async function seedPlayerExpedition() {
    const seededUser = await seedUsers()

    const existingExpeditionRun = await db.query.playerExpeditionRuns.findFirst({
        where: eq(playerExpeditionRuns.userId, seededUser.id),
    });


    const expedition = await db.query.expeditionTemplates.findFirst({
        where: eq(expeditionTemplates.code, "expedition_001"),
    });

    if (!expedition) {
        throw new Error("Seed expedition template missing: expedition_001");
    }


    const seededFleet = await db.query.fleets.findFirst({
        where: eq(fleets.userId, seededUser.id),
    });

    if (!seededFleet) {
        throw new Error("Seed fleet missing after fleet baseline insert");
    }
    if (!existingExpeditionRun) {
        const nowTs = new Date();
        const startedAt = new Date(nowTs.getTime() - 45 * 60 * 1000);
        const endsAt = new Date(startedAt.getTime() + expedition.durationMinutes * 60 * 1000);
        const completedAt = new Date(endsAt.getTime() + 60 * 1000);
        const claimedAt = new Date(completedAt.getTime() + 60 * 1000);

        await db.insert(playerExpeditionRuns).values({
            userId: seededUser.id,
            fleetId: seededFleet.id,
            expeditionTemplateId: expedition.id,
            status: "claimed",
            fuelCostSnapshot: expedition.fuelCost,
            ammoCostSnapshot: expedition.ammoCost,
            rewardBonusSnapshotBps: 500,
            startedAt,
            endsAt,
            completedAt,
            claimedAt,
            claimIdempotencyKey: `seed_expedition_claim_${seededUser.id}`,
        });
    }

    const seededExpeditionRun = await db.query.playerExpeditionRuns.findFirst({
        where: eq(playerExpeditionRuns.userId, seededUser.id),
    });

    if (!seededExpeditionRun) {
        throw new Error("Seed expedition run missing after runtime seed insert");
    }

    await db.insert(playerExpeditionRunRewards).values([
        {
            playerExpeditionRunId: seededExpeditionRun.id,
            resourceType: "fuel",
            baseAmount: 60,
            bonusAmount: 3,
            totalAmount: 63,
        },
        {
            playerExpeditionRunId: seededExpeditionRun.id,
            resourceType: "ammo",
            baseAmount: 40,
            bonusAmount: 2,
            totalAmount: 42,
        },
    ]).onConflictDoNothing();


}