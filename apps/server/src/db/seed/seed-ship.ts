
import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    shipTemplates,
    shipTemplateEquipmentSlots,
    shipLevelExpThresholds,
    equipmentTemplates
} from "../schema";
import { db } from "../client"
import { eq, sql } from "drizzle-orm"


export async function seedShip() {
    await db.insert(shipTemplates).values([
        {
            code: "fubuki_base",
            name: "Fubuki",
            description: "Starter destroyer template",
            rarity: 2,
            shipType: "destroyer",
            shipClass: "Fubuki",
            nationality: 'Japan',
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
            nationality: 'Japan',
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
    const fubukiTemplate = await db.query.shipTemplates.findFirst({
        where: eq(shipTemplates.code, "fubuki_base")
    });
    const akagiTemplate = await db.query.shipTemplates.findFirst({
        where: eq(shipTemplates.code, "akagi_base")
    });

    // 2. Fetch the newly seeded default equipment templates
    const destroyerGun = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin")
    });
    const basicFighter = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_ac_type0_fighter")
    });

    if (!fubukiTemplate || !akagiTemplate || !destroyerGun || !basicFighter) {
        throw new Error("Required baseline ship or equipment templates are missing for slot seeding.");
    }

    const templates = [fubukiTemplate, akagiTemplate];

    // 3. Build the payload, mapping specific gear to Slot 0
    const equipmentSlotsToInsert = templates.flatMap((template) =>
        Array.from({ length: template.slotCount }, (_, index) => {
            let defaultEquipmentId: number | null = null;

            // Fubuki gets the Twin Gun in slot 0
            if (template.code === "fubuki_base" && index === 0) {
                defaultEquipmentId = destroyerGun.id;
            }
            // Akagi gets the Fighter in slot 0
            else if (template.code === "akagi_base" && index === 0) {
                defaultEquipmentId = basicFighter.id;
            }

            return {
                shipTemplateId: template.id,
                slotIndex: index,
                defaultEquipmentTemplateId: defaultEquipmentId, // Pass the foreign key here!
            };
        })
    );

    await db.insert(shipTemplateEquipmentSlots)
        .values(equipmentSlotsToInsert)
        .onConflictDoUpdate({
            target: [shipTemplateEquipmentSlots.shipTemplateId, shipTemplateEquipmentSlots.slotIndex],
            // Update the equipment if the slot relationship already exists
            set: {
                defaultEquipmentTemplateId: sql`EXCLUDED.default_equipment_template_id`
            },
        });
}

export async function seedShipGrowth() {
    const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
    let cumulativeExp = 0n;
    
    for (let level = 1; level <= 150; level += 1) {
        const required = level === 150 ? 0n : BigInt(100 + (level * 20));
        expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
        cumulativeExp += required;
    }
    await db
        .insert(shipLevelExpThresholds)
        .values(expRows)
        .onConflictDoUpdate({
            // 1. Target must be the unique identifier/primary key
            target: [shipLevelExpThresholds.level], 
            // 2. Pass the dynamic object directly to 'set'
            set: syncColumnsOnConflict(shipLevelExpThresholds, ['level', 'createdAt']) 
        });
}