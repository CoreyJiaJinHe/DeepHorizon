


import { ensureUser, syncColumnsOnConflict,getShipRoster, getShipTemplateByCodeName , seedUsers} from "../utils";
import {
    playerRepairDocks,
    equipmentTemplates,
    rosterEquipmentAssignments,
    rosterEntries
} from "../../schema";
import { db } from "../../client"
import { eq } from "drizzle-orm"



export async function seedPlayerRepairs() {
    const seededUser = await seedUsers()
    const seededRoster = await getShipRoster(1, seededUser.id)
    const fubukiTemplate = await getShipTemplateByCodeName(seededRoster.shipTemplateCode)
    const existingRepairRun = await db.query.playerRepairDocks.findFirst({
        where: eq(playerRepairDocks.userId, seededUser.id),
    });

    if (!existingRepairRun) {
        const nowTs = new Date();
        const startedAt = new Date(nowTs.getTime() - 120 * 60 * 1000);
        const endsAt = new Date(startedAt.getTime() + 30 * 60 * 1000);
        const completedAt = new Date(endsAt.getTime() + 60 * 1000);
        const claimedAt = new Date(completedAt.getTime() + 60 * 1000);

        await db.insert(playerRepairDocks).values({
            userId: seededUser.id,
            playerShipId: seededRoster.playerShipId,
            dockIndex: 0,
            hpLostSnapshot: 5,
            shipWeightSnapshot: fubukiTemplate.weight ?? 0,
            shipLevelSnapshot: seededRoster.level,
            durationMinutesSnapshot: 30,
            startedAt,
            endsAt,
        });
    }

}