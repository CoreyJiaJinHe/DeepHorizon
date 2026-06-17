

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    facilityUpgradeTemplates, 
    facilityUpgradeCosts
} from "../schema";
import { db } from "../client"
import { eq, and } from "drizzle-orm"


export async function seedBase() {
    // 1. Insert the upgrade templates for target levels
    // .returning() grabs the generated IDs immediately so we don't have to query for them later
    const insertedTemplates = await db.insert(facilityUpgradeTemplates)
        .values([
            { facilityType: "armoury", toLevel: 2 },
            { facilityType: "dockyard", toLevel: 2 },
            { facilityType: "hq", toLevel: 2 },
            { facilityType: "refinery", toLevel: 2 },
            { facilityType: "warehouse", toLevel: 2 },
        ])
        // If a template for this facility and level already exists, skip it, but return everything
        .onConflictDoNothing({ target: [facilityUpgradeTemplates.facilityType, facilityUpgradeTemplates.toLevel] })
        .returning({ 
            id: facilityUpgradeTemplates.id, 
            facilityType: facilityUpgradeTemplates.facilityType, 
            toLevel: facilityUpgradeTemplates.toLevel 
        });

    
    // --- ON CONFLICT DO NOTHING HANDLING ---
    // If the rows already existed, .returning() might be empty.
    // To keep the seed script robust, we reconstruct a map of our template IDs.
    const templateMap: Record<string, number> = {};

    if (insertedTemplates.length > 0) {
        for (const t of insertedTemplates) {
            templateMap[`${t.facilityType}_lv${t.toLevel}`] = t.id;
        }
    } else {
        // Fallback: Fetch them if they already existed prior to running the seed script
        const existing = await db.select().from(facilityUpgradeTemplates);
        for (const t of existing) {
            templateMap[`${t.facilityType}_lv${t.toLevel}`] = t.id;
        }
    }
    // Verify everything we need is present before moving on to costs
    const armouryLv2Id = templateMap ["armoury_lv2"];
    const dockyardLv2Id= templateMap["dockyard_lv2"];
    const hqLv2Id = templateMap["hq_lv2"];
    const refineryLv2Id = templateMap["refinery_lv2"];
    const warehouseLv2Id = templateMap["warehouse_lv2"];


    if (!warehouseLv2Id || !refineryLv2Id || !hqLv2Id) {
        throw new Error("Seed facility upgrade templates missing or could not be mapped.");
    }

    // 2. Insert the multi-resource costs tied to each facility upgrade step
    await db.insert(facilityUpgradeCosts)
        .values([

            // Armoury Level 2 Costs
            {facilityUpgradeTemplateId: armouryLv2Id, resourceType: "premium_material", amount: 2 },

            // Dockyard Level 2 Costs
            {facilityUpgradeTemplateId: dockyardLv2Id, resourceType: "premium_material", amount: 2 },

            // HQ Level 2 Costs
            { facilityUpgradeTemplateId: hqLv2Id, resourceType: "premium_material", amount: 2 },

            // Refinery Level 2 Costs
            { facilityUpgradeTemplateId: refineryLv2Id, resourceType: "fuel", amount: 300 },
            { facilityUpgradeTemplateId: refineryLv2Id, resourceType: "ammo", amount: 150 },

            // Warehouse Level 2 Costs
            { facilityUpgradeTemplateId: warehouseLv2Id, resourceType: "fuel", amount: 200 },
            { facilityUpgradeTemplateId: warehouseLv2Id, resourceType: "steel", amount: 120 },
            { facilityUpgradeTemplateId: warehouseLv2Id, resourceType: "bauxite", amount: 80 },
        ])
        .onConflictDoNothing();
}