

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    equipmentTemplates,
    equipmentTemplateUpgradeCosts,
    equipmentTemplateStats,
    // equipmentTemplateTags,
    equipmentTemplateUpgradeStats,
    equipmentTagEnum,
} from "../schema";
import { db } from "../client"
import { eq } from "drizzle-orm"



export async function seedEquipment() {

    // 3) Seed a small equipment template set.
    await db.insert(equipmentTemplates).values([
        {
            code: "aux_log_drum_canister",
            name: "Drum Canister",
            description: "Auxiliary logistics equipment",
            type: "auxiliary",
            rarity: 2,
            behaviorKey: "none",
            maxUpgradeLevel: 0,
            isAbyssalGear: false
        },
        {
            code: "aux_con_basic_repair_team",
            name: "Basic Repair Team",
            description: "Emergency repair consumable",
            type: "special",
            rarity: 3,
            behaviorKey: "none",
            maxUpgradeLevel: 0,
            isAbyssalGear: false
        },
        {
            //Old code is 127mm_twin_gun
            //New code:
            code: "wpn_dd_127mm_twin",
            name: "12.7cm Twin Gun Mount",
            description: "Upgradeable starter main gun",
            type: "main_gun",
            rarity: 2,
            behaviorKey: "none",
            maxUpgradeLevel: 10,
            isAbyssalGear: false
        },
        {
            code: "wpn_ac_type0_fighter",
            name: "Type Zero Fighter",
            description: "Basic Airplane Fighter",
            type: "fighter",
            rarity: 2,
            behaviorKey: "initial_air_battle",
            maxUpgradeLevel: 10,
            isAbyssalGear: false
        },
        {
            code: "wpn_aby_127mm_single",
            name: "Abyssal 12.7cm Single Gun Mount",
            description: "A Basic Enemy main gun",
            type: "main_gun",
            rarity: 1,
            behaviorKey: "none",
            maxUpgradeLevel: 10,
            isAbyssalGear: true
        }
    ]).onConflictDoUpdate({ 
        target: equipmentTemplates.code,
        set: syncColumnsOnConflict(equipmentTemplates, ['code', 'createdAt'])
    });
}

export async function seedEquipmentTemplateStats() {
    const twinGun = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin"),
    });
    if (!twinGun) {
        throw new Error("Seed equipment template missing: wpn_dd_127mm_twin");
    }
    await db.insert(equipmentTemplateStats).values([
        { equipmentTemplateId: twinGun.id, statKey: "firepower", statValue: 2 },
        { equipmentTemplateId: twinGun.id, statKey: "aa", statValue: 1 },
    ]).onConflictDoUpdate({ 
        target: equipmentTemplateStats.equipmentTemplateId,
        set: syncColumnsOnConflict(equipmentTemplateStats, ['equipmentTemplateId'])
    });

    await db.insert(equipmentTemplateUpgradeStats).values([
        { equipmentTemplateId: twinGun.id, upgradeLevel: 1, statKey: "firepower", statDelta: 1 },
        { equipmentTemplateId: twinGun.id, upgradeLevel: 2, statKey: "firepower", statDelta: 1 },
    ]).onConflictDoUpdate({ 
        target: equipmentTemplateStats.equipmentTemplateId,
        set: syncColumnsOnConflict(equipmentTemplateStats, ['equipmentTemplateId'])
    });
}

export async function seedEquipmentImprovement() {
    const twinGun = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin"),
    });

    if (!twinGun) {
        throw new Error("Seed equipment template missing: wpn_dd_127mm_twin");
    }

    await db.insert(equipmentTemplateUpgradeCosts).values([
        // Level 1 consumes multiple resources at once.
        { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "fuel", amount: 30 },
        { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "steel", amount: 40 },
        { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "improvement_material", amount: 1 },
        // Level 2 also uses a mixed resource bundle.
        { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "ammo", amount: 25 },
        { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "steel", amount: 55 },
        { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "improvement_material", amount: 2 },
    ]).onConflictDoUpdate({ 
        target: equipmentTemplateUpgradeCosts.equipmentTemplateId,
        set: syncColumnsOnConflict(equipmentTemplateUpgradeCosts, ['equipmentTemplateId'])
    });
}