

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    expeditionTemplates,
    expeditionRewards,
    expeditionShipTypeRequirements,
    expeditionStatRequirements,
    expeditionEquipmentRequirements,
    expeditionRewardModifiers,
    allResourceTypes as resourceTypeEnum,
    shipTypeEnum,
    shipStatKeyEnum,
    shipSpeedEnum,
    shipRangeEnum,
    equipmentTagEnum,
} from "../schema";
import { db } from "../client"
import { eq } from "drizzle-orm"

export async function seedExpedition() {
    await db.insert(expeditionTemplates).values({
        code: "expedition_001",
        name: "Coastal Patrol",
        description: "Short logistics patrol with basic returns",
        durationMinutes: 30,
        minFleetSize: 2,
        maxFleetSize: 6,
        baseShipExp: 10,
        fuelCost: 20,
        ammoCost: 20,
        isSpecial: false,
    }).onConflictDoNothing({ target: expeditionTemplates.code });

    const expedition = await db.query.expeditionTemplates.findFirst({
        where: eq(expeditionTemplates.code, "expedition_001"),
    });

    if (!expedition) {
        throw new Error("Seed expedition template missing: expedition_001");
    }

    await db.insert(expeditionRewards).values([
        { expeditionTemplateId: expedition.id, resourceType: "fuel", baseAmount: 60 },
        { expeditionTemplateId: expedition.id, resourceType: "ammo", baseAmount: 40 },
        { expeditionTemplateId: expedition.id, resourceType: "steel", baseAmount: 30 },
        { expeditionTemplateId: expedition.id, resourceType: "instant_repair", baseAmount: 1 },
    ]).onConflictDoNothing();

    await db.insert(expeditionShipTypeRequirements).values([
        { expeditionTemplateId: expedition.id, shipType: "destroyer", minimumCount: 1 },
    ]).onConflictDoNothing();

    await db.insert(expeditionStatRequirements).values([
        { expeditionTemplateId: expedition.id, statKey: "los", minimumValue: 5 },
    ]).onConflictDoNothing();

    await db.insert(expeditionEquipmentRequirements).values([
        { expeditionTemplateId: expedition.id, equipmentTag: "drum", minimumCount: 1 },
    ]).onConflictDoNothing();

    await db.insert(expeditionRewardModifiers).values([
        {
            expeditionTemplateId: expedition.id,
            triggerEquipmentTag: "drum",
            minimumTagCount: 1,
            resourceType: "fuel",
            bonusPercentBps: 500,
            maxBonusPercentBps: 1500,
        },
    ]).onConflictDoNothing();
}



export interface JsonExpeditionReward { 
    resourceType: typeof resourceTypeEnum.enumValues[number]; 
    baseAmount: number;
}
export interface JsonShipTypeReq { 
    shipType: typeof shipTypeEnum.enumValues[number]; 
    minimumCount: number;
}
export interface JsonStatReq { 
    statKey: typeof shipStatKeyEnum.enumValues[number]; 
    minimumValue: number; 
}
export interface JsonEquipReq {
    equipmentTag: typeof equipmentTagEnum.enumValues[number];
    minimumCount: number; 
}
export interface JsonRewardMod { 
    triggerEquipmentTag: typeof equipmentTagEnum.enumValues[number];
    minimumTagCount: number; 
    resourceType: typeof resourceTypeEnum.enumValues[number]; 
    bonusPercentBps: number; 
    maxBonusPercentBps: number; }

export interface UnifiedJsonExpedition {
    code: string; name: string; description: string; durationMinutes: number;
    minFleetSize: number; maxFleetSize: number; baseShipExp: number;
    fuelCost: number; ammoCost: number; isSpecial: boolean;
    rewards?: JsonExpeditionReward[];
    shipTypeRequirements?: JsonShipTypeReq[];
    statRequirements?: JsonStatReq[];
    equipmentRequirements?: JsonEquipReq[];
    rewardModifiers?: JsonRewardMod[];
}

export async function seedExpeditionsFromJSON(jsonContent: string) {
    if (!jsonContent?.trim()) return;
    const expeditions = JSON.parse(jsonContent) as UnifiedJsonExpedition[];

    console.log(`⚓ Ingesting ${expeditions.length} logistics expedition matrices...`);

    for (const exp of expeditions) {
        await db.transaction(async (tx) => {
            // 1. Core Template Insertion + Immediate Primary Key Retrieval
            const [inserted] = await tx.insert(expeditionTemplates)
                .values({
                    code: exp.code,
                    name: exp.name,
                    description: exp.description,
                    durationMinutes: exp.durationMinutes,
                    minFleetSize: exp.minFleetSize,
                    maxFleetSize: exp.maxFleetSize,
                    baseShipExp: exp.baseShipExp,
                    fuelCost: exp.fuelCost,
                    ammoCost: exp.ammoCost,
                    isSpecial: exp.isSpecial,
                })
                .onConflictDoUpdate({
                    target: expeditionTemplates.code,
                    set: syncColumnsOnConflict(expeditionTemplates, ['code'])
                })
                .returning({ id: expeditionTemplates.id });

            const targetId = inserted.id;

            // 2. Clear out sub-table entries to ensure synchronizing structural deletions works
            await tx.delete(expeditionRewards).where(eq(expeditionRewards.expeditionTemplateId, targetId));
            await tx.delete(expeditionShipTypeRequirements).where(eq(expeditionShipTypeRequirements.expeditionTemplateId, targetId));
            await tx.delete(expeditionStatRequirements).where(eq(expeditionStatRequirements.expeditionTemplateId, targetId));
            await tx.delete(expeditionEquipmentRequirements).where(eq(expeditionEquipmentRequirements.expeditionTemplateId, targetId));
            await tx.delete(expeditionRewardModifiers).where(eq(expeditionRewardModifiers.expeditionTemplateId, targetId));

            // 3. Populate Dependencies safely with fresh row mappings
            if (exp.rewards?.length) {
                await tx.insert(expeditionRewards).values(
                    exp.rewards.map(r => ({ expeditionTemplateId: targetId, ...r }))
                );
            }

            if (exp.shipTypeRequirements?.length) {
                await tx.insert(expeditionShipTypeRequirements).values(
                    exp.shipTypeRequirements.map(s => ({ expeditionTemplateId: targetId, ...s }))
                );
            }

            if (exp.statRequirements?.length) {
                await tx.insert(expeditionStatRequirements).values(
                    exp.statRequirements.map(st => ({ expeditionTemplateId: targetId, ...st }))
                );
            }

            if (exp.equipmentRequirements?.length) {
                await tx.insert(expeditionEquipmentRequirements).values(
                    exp.equipmentRequirements.map(e => ({ expeditionTemplateId: targetId, ...e }))
                );
            }

            if (exp.rewardModifiers?.length) {
                await tx.insert(expeditionRewardModifiers).values(
                    exp.rewardModifiers.map(m => ({ expeditionTemplateId: targetId, ...m }))
                );
            }
        });
    }
    console.log("✅ Expedition baseline arrays fully synchronized!");
}