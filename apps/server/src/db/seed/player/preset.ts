


import { ensureUser, syncColumnsOnConflict, getShipTemplateByCodeName, getEquipmentTemplate,getShipRoster, getEquipmentRoster, seedUsers } from "../utils";
import {
    fleetPresets,
    fleetPresetMembers,
    rosterEntries,
    shipEquipmentPresets,
    shipEquipmentPresetItems
} from "../../schema";
import { db } from "../../client"
import { eq, and } from "drizzle-orm"



export async function seedPresets() {
    const seededUser = await seedUsers()

    const fubukiTemplate = await getShipTemplateByCodeName("fubuki_base")

    await db.insert(fleetPresets).values({
        userId: seededUser.id,
        name: "Starter Preset",
        sortOrder: 0,
    }).onConflictDoNothing();

    const seededFleetPreset = await db.query.fleetPresets.findFirst({
        where: eq(fleetPresets.userId, seededUser.id),
    });

    if (!seededFleetPreset) {
        throw new Error("Seed fleet preset missing after insert");
    }

    const fubuki=await getShipRoster(1, seededUser.id)

    const seedShips = [fubuki];

    // 2. Map dynamically based on the array's index
    const insertPayload = seedShips.map((ship, index) => ({
        fleetPresetId: seededFleetPreset.id,
        slotIndex: index, // Automatically 0, 1, 2, etc.
        rosterEntryId: ship.playerShipId,
    }));

    // 3. Insert the entire batch dynamically
    if (insertPayload.length > 0) {
    await db.insert(fleetPresetMembers).values(insertPayload).onConflictDoNothing();
    }


    // await db.insert(fleetPresetMembers).values([
    //     { fleetPresetId: seededFleetPreset.id, slotIndex: 0, rosterEntryId: fubuki.id },
    //     { fleetPresetId: seededFleetPreset.id, slotIndex: 1, rosterEntryId: akagi.id },
    // ]).onConflictDoNothing();

    await db.insert(shipEquipmentPresets).values({
        userId: seededUser.id,
        name: "Starter DD Gun Preset",
        shipTemplateId: fubukiTemplate.id,
        sortOrder: 0,
    }).onConflictDoNothing();

    const seededShipEquipPreset = await db.query.shipEquipmentPresets.findFirst({
        where: eq(shipEquipmentPresets.userId, seededUser.id),
    });

    if (!seededShipEquipPreset) {
        throw new Error("Seed ship equipment preset missing after insert");
    }


    const twinGun = await getEquipmentTemplate("wpn_dd_127mm_twin")

    const twinGunEquipment = await getEquipmentRoster(twinGun.id, seededUser.id)

    await db.insert(shipEquipmentPresetItems).values([
        { shipEquipmentPresetId: seededShipEquipPreset.id, slotIndex: 0, playerEquipmentId: twinGunEquipment.equipmentTemplateId },
    ]).onConflictDoNothing();

}