

import { ensureUser, syncColumnsOnConflict, seedUsers } from "../utils";
import {
    rosterEntries,
    shipTemplates,
    shipLimitBreakEvents,
    shipLuckGrowthEvents
} from "../../schema";
import { db } from "../../client"
import { eq, max } from "drizzle-orm"


export async function calculateHighestPlayerShipID(playerID: number) {
    const highestShip = await db.select({ currentMax: max(rosterEntries.playerShipId) })
        .from(rosterEntries)
        .where(eq(rosterEntries.userId, playerID))

    const nextPlayerShipID = (highestShip[0]?.currentMax ?? 0) + 1;
    return nextPlayerShipID
}


export async function seedPlayerRoster() {

    const seededUser = await seedUsers()
    const existingRoster = await db.query.rosterEntries.findFirst({
        where: eq(rosterEntries.userId, seededUser.id),
    });

    if (!existingRoster) {
        const fubuki = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "japan_fubuki_1927_base") });
        if (!fubuki) throw new Error("Seed ship template missing: japan_fubuki_1927_base");

        let nextPlayerShipID = await calculateHighestPlayerShipID(seededUser.id)

        await db.insert(rosterEntries)
            .values({
                userId: seededUser.id,
                playerShipId: nextPlayerShipID,
                shipTemplateCode: fubuki.code,
                level: 1,
                currentFirepower: fubuki.firepower,
                currentTorpedo: fubuki.torpedo,
                currentAa: fubuki.aa,
                currentArmor: fubuki.armor,
                currentEvasion: fubuki.evasion,
                currentAsw: fubuki.asw,
                currentLos: fubuki.los,
                currentLuck: fubuki.luck,
                maxHp: fubuki.hp,
                currentHp: fubuki.hp,
                currentFuel: fubuki.totalFuel,
                currentAmmo: fubuki.totalAmmo,
                currentAirplaneCount: fubuki.airplaneCount,
                maxAirplaneCount: fubuki.airplaneCount,
                
                isLocked: false,
            })
            .onConflictDoUpdate({
                target: [
                    rosterEntries.userId, 
                    rosterEntries.playerShipId
                ],
                set: syncColumnsOnConflict(rosterEntries, ['userId', 'createdAt'])
            });
        ;

        nextPlayerShipID = await calculateHighestPlayerShipID(seededUser.id)

        await db.insert(rosterEntries).values({
            userId: seededUser.id,
            playerShipId: nextPlayerShipID,
            shipTemplateCode: fubuki.code,
            level: 5,
            currentFirepower: fubuki.firepower + 20,
            currentTorpedo: fubuki.torpedo + 20,
            currentAa: fubuki.aa + 5,
            currentArmor: fubuki.armor + 20,
            currentEvasion: fubuki.evasion + 10,
            currentAsw: fubuki.asw,
            currentLos: fubuki.los,
            currentLuck: fubuki.luck,
            maxHp: fubuki.hp,
            currentHp: fubuki.hp,
            currentFuel: fubuki.totalFuel,
            currentAmmo: fubuki.totalAmmo,
            currentAirplaneCount: fubuki.airplaneCount,
            maxAirplaneCount: fubuki.airplaneCount,
            isLocked: false,
        });

    }

    const seededRoster = await db.query.rosterEntries.findFirst({
        where: eq(rosterEntries.userId, seededUser.id),
    });

    if (!seededRoster) {
        throw new Error("Seed roster entry missing after roster baseline insert");
    }

    const existingLimitBreakEvent = await db.query.shipLimitBreakEvents.findFirst({
        where: eq(shipLimitBreakEvents.rosterEntryId, seededRoster.id),
    });

    const fubukiTemplate = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "japan_fubuki_1927_base") });
    if (!fubukiTemplate) {
        throw new Error("Seed ship templates missing for slot seed baseline");
    }

    if (!existingLimitBreakEvent) {
        await db.insert(shipLimitBreakEvents).values({
            userId: seededUser.id,
            rosterEntryId: seededRoster.id,
            consumedShipTemplateCode: fubukiTemplate.code,
            consumedRosterEntryId: null,
            previousLimitBreakCount: 0,
            newLimitBreakCount: 1,
            previousMaxLevel: 100,
            newMaxLevel: 110,
            idempotencyKey: `seed_limit_break_${seededUser.id}`,
        });
    }

    const existingLuckGrowthEvent = await db.query.shipLuckGrowthEvents.findFirst({
        where: eq(shipLuckGrowthEvents.rosterEntryId, seededRoster.id),
    });

    if (!existingLuckGrowthEvent) {
        await db.insert(shipLuckGrowthEvents).values({
            userId: seededUser.id,
            rosterEntryId: seededRoster.id,
            consumedShipTemplateCode: fubukiTemplate.code,
            consumedRosterEntryId: null,
            previousLuckBonus: 0,
            newLuckBonus: 1,
            idempotencyKey: `seed_luck_growth_${seededUser.id}`,
        });
    }
}


