


import { ensureUser, syncColumnsOnConflict,getShipRoster, getShipTemplateByID , seedUsers} from "../utils";
import {
    playerRepairRuns,
    equipmentTemplates,
    rosterEquipmentAssignments,
    rosterEntries
} from "../../schema";
import { db } from "../../client"
import { eq } from "drizzle-orm"



export async function seedPlayerRepairs() {
    const seededUser = await seedUsers()
    const seededRoster = await getShipRoster(1, seededUser.id)
    const fubukiTemplate = await getShipTemplateByID(seededRoster.shipTemplateId)
    const existingRepairRun = await db.query.playerRepairRuns.findFirst({
        where: eq(playerRepairRuns.userId, seededUser.id),
    });

    if (!existingRepairRun) {
        const nowTs = new Date();
        const startedAt = new Date(nowTs.getTime() - 120 * 60 * 1000);
        const endsAt = new Date(startedAt.getTime() + 30 * 60 * 1000);
        const completedAt = new Date(endsAt.getTime() + 60 * 1000);
        const claimedAt = new Date(completedAt.getTime() + 60 * 1000);

        await db.insert(playerRepairRuns).values({
            userId: seededUser.id,
            rosterEntryId: seededRoster.id,
            status: "claimed",
            hpLostSnapshot: 5,
            shipWeightSnapshot: fubukiTemplate.weight,
            shipLevelSnapshot: seededRoster.level,
            durationMinutesSnapshot: 30,
            startedAt,
            endsAt,
            completedAt,
            claimedAt,
            claimIdempotencyKey: `seed_repair_claim_${seededUser.id}`,
        });
    }

}