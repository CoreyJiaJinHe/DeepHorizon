


import { ensureUser, syncColumnsOnConflict, seedUsers} from "../utils";
import {
    playerEquipment,
    equipmentTemplates,
    rosterEquipmentAssignments,
    rosterEntries
} from "../../schema";
import { db } from "../../client"
import { eq } from "drizzle-orm"



export async function seedPlayerEquipment() {
    const seededUser = await seedUsers()

    const existingPlayerEquipment = await db.query.playerEquipment.findFirst({
        where: eq(playerEquipment.userId, seededUser.id),
    });


    const twinGun = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin"),
    });
    if (!twinGun) {
        throw new Error("Seed equipment template missing: wpn_dd_127mm_twin");
    }

    if (!existingPlayerEquipment) {
        await db.insert(playerEquipment).values({
            userId: seededUser.id,
            equipmentTemplateId: twinGun.id,
            upgradeLevel: 1,
            isLocked: false,
        });
    }

    const seededPlayerEquipment = await db.query.playerEquipment.findFirst({
        where: eq(playerEquipment.userId, seededUser.id),
    });
    if (!seededPlayerEquipment) {
        throw new Error("Seed player equipment missing after insert");
    }

    const seededRoster = await db.query.rosterEntries.findFirst({
        where: eq(rosterEntries.userId, seededUser.id),
    });

    if (!seededRoster) {
        throw new Error("Seed roster entry missing after roster baseline insert");
    }
    await db.insert(rosterEquipmentAssignments).values({
        rosterEntryId: seededRoster.id,
        slotIndex: 0,
        playerEquipmentId: seededPlayerEquipment.id,
    }).onConflictDoNothing();
}