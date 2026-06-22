

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    facilityUpgradeTemplates,
    facilityUpgradeCosts
} from "../schema";
import { db } from "../client"
import { eq, and } from "drizzle-orm"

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
