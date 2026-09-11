import { ensureUser, syncColumnsOnConflict, seedUsers } from "../utils";
import {
    playerEquipment,
    equipmentTemplates,
    rosterEquipmentAssignments,
    rosterEntries
} from "../../schema";
import { db } from "../../client"
import { eq, and } from "drizzle-orm"

export async function seedPlayerEquipment() {
    const seededUser = await seedUsers();
    const targetCode = "wpn_dd_127mm/50_type3_twin";
    // 1. Fetch the equipment template first so we can pinpoint the exact item
    const twinGun = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, targetCode),
    });
    if (!twinGun) {
        throw new Error("Seed equipment template missing: wpn_dd_127mm/50_type3_twin");
    }

    // 2. Query for this SPECIFIC combination instead of just any equipment the user has
    const existingPlayerEquipment = await db.query.playerEquipment.findFirst({
        where: and(
            eq(playerEquipment.userId, seededUser.id),
            eq(playerEquipment.equipmentTemplateCode, twinGun.code)
        ),
    });

    let targetEquipmentId: number;

    // 3. Keep the conditional logic, but add an update routine if it already exists
    if (!existingPlayerEquipment) {
        const [inserted] = await db.insert(playerEquipment).values({
            userId: seededUser.id,
            equipmentTemplateCode: twinGun.code,
            upgradeLevel: 1,
            isLocked: false,
        }).returning({ id: playerEquipment.id });

        if (!inserted) {
            throw new Error("Failed to insert seed player equipment");
        }
        targetEquipmentId = inserted.id;
    } else {
        // If it exists, sync/update the non-identifying fields to keep seed accurate
        const [updated] = await db.update(playerEquipment)
            .set({
                upgradeLevel: 1,
                isLocked: false,
            })
            .where(eq(playerEquipment.id, existingPlayerEquipment.id))
            .returning({ id: playerEquipment.id });

        targetEquipmentId = updated.id;
    }

    // 4. Cleaned up the redundant "findFirst" verification step since we have targetEquipmentId
    const seededRoster = await db.query.rosterEntries.findFirst({
        where: eq(rosterEntries.userId, seededUser.id),
    });

    if (!seededRoster) {
        throw new Error("Seed roster entry missing after roster baseline insert");
    }

    await db.insert(rosterEquipmentAssignments).values({
        userId: seededRoster.userId,
        playerShipId: seededRoster.playerShipId, // Composite block component 2 (or nextPlayerShipID)
        slotIndex: 0,
        playerEquipmentId: targetEquipmentId, // Guarantees the correct ID is passed downstream
    }).onConflictDoNothing();
}