

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    expeditionTemplates,
    expeditionRewards,
    expeditionShipTypeRequirements,
    expeditionStatRequirements,
    expeditionEquipmentRequirements,
    expeditionRewardModifiers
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