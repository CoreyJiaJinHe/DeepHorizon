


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

    const fubukiTemplate = await getShipTemplateByCodeName("japan_fubuki_1927_base")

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

    const firstRosterEntry = await db.query.rosterEntries.findFirst({
    where: eq(rosterEntries.userId, seededUser.id),
    });

    if (!firstRosterEntry) {
    throw new Error("Cannot seed presets: No roster entries found for test user.");
    }

    const existingPreset = await db.query.fleetPresetMembers.findFirst({
        where: eq(fleetPresetMembers.fleetPresetId, seededFleetPreset.id )
    })

    if (!existingPreset){
        await db.insert(fleetPresetMembers).values({
        fleetPresetId: seededFleetPreset.id,
        slotIndex: 0,
        rosterEntryId: firstRosterEntry.id, // Dynamic ID lookup
        });
    }


    await db.insert(shipEquipmentPresets).values({
        userId: seededUser.id,
        name: "Starter DD Gun Preset",
        shipTemplateCode: fubukiTemplate.code,
        sortOrder: 0,
    }).onConflictDoNothing();

    const seededShipEquipPreset = await db.query.shipEquipmentPresets.findFirst({
        where: eq(shipEquipmentPresets.userId, seededUser.id),
    });

    if (!seededShipEquipPreset) {
        throw new Error("Seed ship equipment preset missing after insert");
    }


    const twinGun = await getEquipmentTemplate("wpn_dd_127mm/50_type3_twin")

    const twinGunEquipment = await getEquipmentRoster(twinGun.code, seededUser.id)

    await db.insert(shipEquipmentPresetItems).values([
        { shipEquipmentPresetId: seededShipEquipPreset.id, slotIndex: 0, playerEquipmentId: twinGunEquipment.id },
    ]).onConflictDoNothing();

}