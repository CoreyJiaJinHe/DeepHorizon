

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    baseUpgradeTemplates,
    baseUpgradeTemplateCosts
} from "./../schema";
import { db } from "./../client"
import { eq, and } from "drizzle-orm"


export async function seedBase() {
    await db.insert(baseUpgradeTemplates).values([
        {
            code: "resource_cap_fuel_lv1",
            category: "resource_cap",
            level: 1,
            resourceType: "fuel",
            increaseAmount: 500,
        },
        {
            code: "passive_regen_fuel_lv1",
            category: "passive_regen",
            level: 1,
            resourceType: "fuel",
            increaseAmount: 10,
        },
        {
            code: "account_cap_shipgirl_lv1",
            category: "account_cap",
            level: 1,
            accountCapType: "shipgirl",
            increaseAmount: 10,
        },
    ]).onConflictDoNothing();

    const resourceCapFuelLv1 = await db.query.baseUpgradeTemplates.findFirst({
        where: eq(baseUpgradeTemplates.code, "resource_cap_fuel_lv1"),
    });
    const passiveRegenFuelLv1 = await db.query.baseUpgradeTemplates.findFirst({
        where: eq(baseUpgradeTemplates.code, "passive_regen_fuel_lv1"),
    });
    const accountCapShipgirlLv1 = await db.query.baseUpgradeTemplates.findFirst({
        where: eq(baseUpgradeTemplates.code, "account_cap_shipgirl_lv1"),
    });

    if (!resourceCapFuelLv1 || !passiveRegenFuelLv1 || !accountCapShipgirlLv1) {
        throw new Error("Seed base upgrade templates not found after insert");
    }


    await db.insert(baseUpgradeTemplateCosts).values([
        { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "fuel", amount: 200 },
        { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "steel", amount: 120 },
        { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "bauxite", amount: 80 },
        { baseUpgradeTemplateId: passiveRegenFuelLv1.id, resourceType: "fuel", amount: 300 },
        { baseUpgradeTemplateId: passiveRegenFuelLv1.id, resourceType: "ammo", amount: 150 },
        { baseUpgradeTemplateId: accountCapShipgirlLv1.id, resourceType: "premium_material", amount: 2 },
    ]).onConflictDoNothing();
}