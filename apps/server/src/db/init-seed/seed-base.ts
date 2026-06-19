

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    facilityUpgradeTemplates,
    facilityUpgradeCosts
} from "../schema";
import { db } from "../client"
import { eq, and } from "drizzle-orm"


// export async function seedBase() {
//     // 1. Insert the upgrade templates for target levels
//     // .returning() grabs the generated IDs immediately so we don't have to query for them later
//     const insertedTemplates = await db.insert(facilityUpgradeTemplates)
//         .values([
//             { facilityType: "armoury", toLevel: 2 },
//             { facilityType: "dockyard", toLevel: 2 },
//             { facilityType: "hq", toLevel: 2 },
//             { facilityType: "refinery", toLevel: 2 },
//             { facilityType: "warehouse", toLevel: 2 },
//         ])
//         // If a template for this facility and level already exists, skip it, but return everything
//         .onConflictDoNothing({ target: [facilityUpgradeTemplates.facilityType, facilityUpgradeTemplates.toLevel] })
//         .returning({
//             id: facilityUpgradeTemplates.id,
//             facilityType: facilityUpgradeTemplates.facilityType,
//             toLevel: facilityUpgradeTemplates.toLevel
//         });


//     // --- ON CONFLICT DO NOTHING HANDLING ---
//     // If the rows already existed, .returning() might be empty.
//     // To keep the seed script robust, we reconstruct a map of our template IDs.
//     const templateMap: Record<string, number> = {};

//     if (insertedTemplates.length > 0) {
//         for (const t of insertedTemplates) {
//             templateMap[`${t.facilityType}_lv${t.toLevel}`] = t.id;
//         }
//     } else {
//         // Fallback: Fetch them if they already existed prior to running the seed script
//         const existing = await db.select().from(facilityUpgradeTemplates);
//         for (const t of existing) {
//             templateMap[`${t.facilityType}_lv${t.toLevel}`] = t.id;
//         }
//     }
//     // Verify everything we need is present before moving on to costs
//     const armouryLv2Id = templateMap["armoury_lv2"];
//     const dockyardLv2Id = templateMap["dockyard_lv2"];
//     const hqLv2Id = templateMap["hq_lv2"];
//     const refineryLv2Id = templateMap["refinery_lv2"];
//     const warehouseLv2Id = templateMap["warehouse_lv2"];


//     if (!warehouseLv2Id || !refineryLv2Id || !hqLv2Id) {
//         throw new Error("Seed facility upgrade templates missing or could not be mapped.");
//     }

//     // 2. Insert the multi-resource costs tied to each facility upgrade step
//     await db.insert(facilityUpgradeCosts)
//         .values([

//             // Armoury Level 2 Costs
//             { facilityUpgradeTemplateId: armouryLv2Id, resourceType: "premium_material", amount: 2 },

//             // Dockyard Level 2 Costs
//             { facilityUpgradeTemplateId: dockyardLv2Id, resourceType: "premium_material", amount: 2 },

//             // HQ Level 2 Costs
//             { facilityUpgradeTemplateId: hqLv2Id, resourceType: "premium_material", amount: 2 },

//             // Refinery Level 2 Costs
//             { facilityUpgradeTemplateId: refineryLv2Id, resourceType: "fuel", amount: 300 },
//             { facilityUpgradeTemplateId: refineryLv2Id, resourceType: "ammo", amount: 150 },

//             // Warehouse Level 2 Costs
//             { facilityUpgradeTemplateId: warehouseLv2Id, resourceType: "fuel", amount: 200 },
//             { facilityUpgradeTemplateId: warehouseLv2Id, resourceType: "steel", amount: 120 },
//             { facilityUpgradeTemplateId: warehouseLv2Id, resourceType: "bauxite", amount: 80 },
//         ])
//         .onConflictDoNothing();
// }


// Type definitions to keep the dynamic parser safe
interface SeedCostItem {
    resourceType: any;
    amount: number;
}

interface SeedLevelNode {
    toLevel: number;
    upgradeCosts: SeedCostItem[];
}

type SeedObjectPayload = Record<string, SeedLevelNode[]>;

export async function seedBaseFromJSON(rawJsonString: string): Promise<void> {
    const seedData: SeedObjectPayload = JSON.parse(rawJsonString);
    const templatesToUpsert: Array<{ facilityType: any; toLevel: number }> = [];
    
    // 1. Gather all individual target template records
    for (const [facilityType, levelsArray] of Object.entries(seedData)) {
        for (const item of levelsArray) {
            templatesToUpsert.push({
                facilityType: facilityType as any,
                toLevel: item.toLevel
            });
        }
    }

    if (templatesToUpsert.length === 0) return;

    // 2. Perform safe batch write to obtain persistent sequence IDs
    const resolvedTemplates = await db.insert(facilityUpgradeTemplates)
        .values(templatesToUpsert)
        .onConflictDoUpdate({
            target: [facilityUpgradeTemplates.facilityType, facilityUpgradeTemplates.toLevel],
            set: { facilityType: facilityUpgradeTemplates.facilityType }
        })
        .returning({
            id: facilityUpgradeTemplates.id,
            facilityType: facilityUpgradeTemplates.facilityType,
            toLevel: facilityUpgradeTemplates.toLevel
        });

    // 3. Reconstruct your original template ID lookup map
    const templateMap: Record<string, number> = {};
    for (const t of resolvedTemplates) {
        templateMap[`${t.facilityType}_lv${t.toLevel}`] = t.id;
    }

    // 4. Map concrete resource dependencies using your strict "upgradeCosts" array matching the JSON
    const costsToInsert: Array<{ facilityUpgradeTemplateId: number; resourceType: any; amount: number }> = [];

    for (const [facilityType, levelsArray] of Object.entries(seedData)) {
        for (const item of levelsArray) {
            const templateId = templateMap[`${facilityType}_lv${item.toLevel}`];
            
            if (!templateId) {
                throw new Error(`Seed facility upgrade templates missing or could not be mapped for: ${facilityType} Level ${item.toLevel}`);
            }

            for (const costItem of item.upgradeCosts) {
                costsToInsert.push({
                    facilityUpgradeTemplateId: templateId,
                    resourceType: costItem.resourceType as any,
                    amount: costItem.amount
                });
            }
        }
    }

    // 5. Batch write all cost constraints down into the database in one single sweep
    if (costsToInsert.length > 0) {
        await db.insert(facilityUpgradeCosts)
            .values(costsToInsert)
            .onConflictDoNothing();
            
        console.log(`[Seed Engine] Successfully verified ${resolvedTemplates.length} templates and updated ${costsToInsert.length} cost parameters.`);
    }
}

import { promises as fs } from 'fs';
import path from 'path';

export async function seedBaseFacilityDatabase() {
    try {
        const envPath = process.env.FACILITY_DATA_PATH;

        if (!envPath) {
            throw new Error('Missing required environment variable: FACILITY_DATA_PATH.');
        }

        const filePath = path.resolve(envPath);
        console.log(`[Seed] Reading facility definition configuration file: ${filePath}`);

        // 1. Read the exact single file payload directly from disk
        const fileContent = await fs.readFile(filePath, 'utf8');
        
        // 2. Fire the engine processor passing the data down
        await seedBaseFromJSON(fileContent);
        console.log('[Seed] Facility database successfully seeded!');

    } catch (error) {
        console.error('[Seed] Failed to seed facility database:', error);
        throw error;
    }
}
