
import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    shipTemplates,
    shipTemplateEquipmentSlots,
    shipLevelExpThresholds
} from "../schema";
import { db } from "../client"
import { eq } from "drizzle-orm"


export async function seedShip() {
    await db.insert(shipTemplates).values([
        {
            code: "fubuki_base",
            name: "Fubuki",
            description: "Starter destroyer template",
            rarity: 2,
            shipType: "destroyer",
            shipClass: "Fubuki",
            nationality: "Japan",
            firepower: 12,
            torpedo: 24,
            aa: 10,
            armor: 9,
            hp: 15,
            evasion: 18,
            airplaneCount: 0,
            asw: 20,
            speed: "fast",
            los: 7,
            range: "short",
            luck: 10,
            capFirepower: 69,
            capTorpedo: 89,
            capAA: 59,
            capArmor: 49,
            capEvasion: 89,
            capASW: 79,
            capLOS: 49,
            capLuck: 49,
            totalFuel: 15,
            totalAmmo: 15,
            weight: 8,
            slotCount: 3,
        },
        {
            code: "akagi_base",
            name: "Akagi",
            description: "Starter carrier template",
            rarity: 4,
            shipType: "aircraft_carrier",
            shipClass: "Akagi",
            nationality: "Japan",
            firepower: 0,
            torpedo: 0,
            aa: 28,
            armor: 32,
            hp: 44,
            evasion: 20,
            airplaneCount: 72,
            asw: 0,
            speed: "fast",
            los: 42,
            range: "long",
            luck: 12,
            capFirepower: 59,
            capTorpedo: 0,
            capAA: 119,
            capArmor: 89,
            capEvasion: 79,
            capASW: 0,
            capLOS: 99,
            capLuck: 69,
            totalFuel: 60,
            totalAmmo: 60,
            weight: 36,
            slotCount: 4,
        },
    ]).onConflictDoUpdate({
        target: shipTemplates.code,
        set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
    });

}

export async function seedShipTemplateEquipmentSlots() {

    const fubukiTemplateForSlots = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "fubuki_base") });
    const akagiTemplateForSlots = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "akagi_base") });

    if (!fubukiTemplateForSlots || !akagiTemplateForSlots) {
        throw new Error("Seed ship templates missing for slot seed baseline");
    }

    await db.insert(shipTemplateEquipmentSlots).values([
        { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 0 },
        { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 1 },
        { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 2 },
        { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 0 },
        { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 1 },
        { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 2 },
        { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 3 },
    ]).onConflictDoNothing();
}

export async function seedShipGrowth() {
    const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
    let cumulativeExp = 0n;
    for (let level = 1; level <= 150; level += 1) {
        const required = level === 150 ? 0n : BigInt(100 + (level * 20));
        expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
        cumulativeExp += required;
    }

    await db.insert(shipLevelExpThresholds).values(expRows).onConflictDoNothing();
}
