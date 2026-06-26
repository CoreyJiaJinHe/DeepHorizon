import { db } from "../client";
import { shipPoolAssignments, shipCraftingBiases, craftingPoolEnum, coreResourceTypes } from "../schema";
import { promises as fs } from 'fs';
import { eq, sql } from "drizzle-orm";
import path from "path";

type CraftingPoolType = typeof craftingPoolEnum.enumValues[number];
type CoreResourceType = typeof coreResourceTypes.enumValues[number];

// Define strict interfaces matching your data structure shapes
interface ShipVariant {
    name: string;
    launchYear: number;
}

interface ShipAsset {
    shipClass: string;
    nationality: string;
    launchYear: number;
    variants?: ShipVariant[];
}

interface CraftingBiasInput {
    resourceType: CoreResourceType;
    resourceThreshold: number;
    biasMultiplier: number;
}

// Represents the schema layout for a ship configuration entry nested under a pool key
interface PoolShipInput {
    nationality: string;
    targetName: string;
    useClassName: boolean;
    additionalDurationMinutes?: number; // Optional minute value to be added onto the pool baseline
    biases?: CraftingBiasInput[];
}

// Dynamic configuration shape mapping directly to your key-value pool layout
type CraftingConfig = Record<CraftingPoolType, PoolShipInput[]>;

/**
 * Calculates the baseline operational duration based on the chosen pool assignment.
 * - light: 30 minutes
 * - heavy: 2 hours
 * - aviation: 6 hours
 * - capital: 4 hours
 * - misc: 1 hour (serves as the light cruiser/fallback baseline)
 */
function getPoolBaseDurationSeconds(pool: CraftingPoolType): number {
    switch (pool) {
        case "light":
            return 30 * 60;
        case "heavy":
            return 2 * 60 * 60;
        case "aviation":
            return 6 * 60 * 60;
        case "capital":
            return 4 * 60 * 60;
        case "misc":
default:
            return 1 * 60 * 60;
    }
}

// Helper recreating your buildModelRow code structure 
function generateBaseDbCode(rawName: string, year: number, nation: string): string {
    const slugName = rawName.toLowerCase().replace(/[\s-]/g, "_");
    const slugNation = nation.toLowerCase().replace(/[\s-]/g, "_");
    return `${slugNation}_${slugName}_${year}_base`; // Strictly 'base' per instructions
}

export async function seedShipCraftingPoolFromJSON(fileContent: string, unifiedShipsData: ShipAsset[]) {
    const craftingData = JSON.parse(fileContent) as CraftingConfig;

    if (!craftingData) {
        console.warn("Warning: Crafting blueprint definition layout empty.");
        return;
    }

    console.log("Commencing ship crafting pool structure resolution mapping...");

    // These arrays collect all configuration rows to write to the database in batch steps
    const pendingPoolInserts: Array<{ shipTemplateCode: string; pool: CraftingPoolType; baseWeight: number; craftDurationSeconds: number }> = [];
    const pendingBiasInserts: Array<{ shipTemplateCode: string; resourceType: CoreResourceType; resourceThreshold: number; biasMultiplier: number }> = [];

    // Safely extract the structural keys driven directly by your runtime database schema enum
    const poolKeys = craftingPoolEnum.enumValues;

    for (const pool of poolKeys) {
        const poolEntries = craftingData[pool];
        if (!poolEntries || poolEntries.length === 0) {
            continue;
        }

        for (const entry of poolEntries) {
            // Scans the combined cross-file array loaded entirely out of band to find the primary record
            const matchedAsset = unifiedShipsData.find(
                (s: ShipAsset) => s.shipClass.toLowerCase() === entry.targetName.toLowerCase() &&
                                   s.nationality.toLowerCase() === entry.nationality.toLowerCase()
            );

            if (!matchedAsset) {
                console.warn(`Configuration mismatch: Base asset for '${entry.targetName} (${entry.nationality})' not found in loaded hull arrays.`);
                continue;
            }

            let targetDbCodes: string[] = [];

            // Scenario A: Expand full class configuration paths to match all variant base hulls
            if (entry.useClassName) {
                if (!matchedAsset.variants || matchedAsset.variants.length === 0) {
                    targetDbCodes.push(generateBaseDbCode(matchedAsset.shipClass, matchedAsset.launchYear, matchedAsset.nationality));
                } else {
                    for (const variant of matchedAsset.variants) {
                        targetDbCodes.push(generateBaseDbCode(variant.name, variant.launchYear, matchedAsset.nationality));
                    }
                }
            } 
            // Scenario B: Isolate exact single-hull configuration profiles
            else {
                targetDbCodes.push(generateBaseDbCode(matchedAsset.shipClass, matchedAsset.launchYear, matchedAsset.nationality));
            }

            // Calculate final compiled duration values completely in code based on the current pool context
            const baseDurationSeconds = getPoolBaseDurationSeconds(pool);
            const dynamicModifierSeconds = (entry.additionalDurationMinutes ?? 0) * 60;
            const totalCalculatedDurationSeconds = baseDurationSeconds + dynamicModifierSeconds;

            // Stash operations for uniform batch execution blocks
            for (const dbCode of targetDbCodes) {
                pendingPoolInserts.push({
                    shipTemplateCode: dbCode,
                    pool: pool,
                    baseWeight: 100, // Balanced flat baseline
                    craftDurationSeconds: totalCalculatedDurationSeconds
                });

                if (entry.biases && entry.biases.length > 0) {
                    for (const condition of entry.biases) {
                        pendingBiasInserts.push({
                            shipTemplateCode: dbCode,
                            resourceType: condition.resourceType,
                            resourceThreshold: condition.resourceThreshold,
                            biasMultiplier: condition.biasMultiplier
                        });
                    }
                }
            }
        }
    }

    // 1. Bulk write base pool structural drop groupings
    if (pendingPoolInserts.length > 0) {
        console.log(`Linking ${pendingPoolInserts.length} base hull pool assignment lines...`);
        await db.insert(shipPoolAssignments)
            .values(pendingPoolInserts)
            .onConflictDoUpdate({
                target: shipPoolAssignments.shipTemplateCode,
                set: {
                    pool: sql`EXCLUDED.pool`,
                    craftDurationSeconds: sql`EXCLUDED.craft_duration_seconds`
                }
            }); 
    }

    // 2. Clear contextual boundaries and update conditional bias frameworks in a batch step
    if (pendingBiasInserts.length > 0) {
        console.log(`Syncing sequential weight modifier records (${pendingBiasInserts.length} conditional sets)...`);
        
        // Clean out historical tracking records matching target codes to prevent layout drift
        const targetsToClean = [...new Set(pendingBiasInserts.map(b => b.shipTemplateCode))];
        for (const code of targetsToClean) {
            await db.delete(shipCraftingBiases).where(eq(shipCraftingBiases.shipTemplateCode, code));
        }

        await db.insert(shipCraftingBiases).values(pendingBiasInserts);
    }

    console.log("Ship crafting pool structural blueprints successfully mapped!");
}

/**
 * Top-level multi-file directory compiler. 
 * Reads all your fleet json files together first, providing complete global lookups.
 */
export async function seedShipCraftingPoolDatabase() {
    try {
        const envShipPath = process.env.SHIP_DATA_PATH;
        const envCraftPoolPath = process.env.SHIP_CRAFTING_POOL_DATA_PATH;

        if (!envShipPath || !envCraftPoolPath) {
            throw new Error("Missing required data setup environment variables: SHIP_DATA_PATH or SHIP_CRAFTING_POOL_DATA_PATH.");
        }

        const folderPath = path.resolve(envShipPath);
        const craftConfigPath = path.resolve(envCraftPoolPath);

        // 1. Read every ship definition across your whole data directory simultaneously
        const allFiles: string[] = await fs.readdir(folderPath);
        const jsonFiles: string[] = allFiles.filter((file: string) => file.endsWith('.json'));

        if (jsonFiles.length === 0) {
            console.warn(`[Ship-Crafting-Pool Seed] Found no core ship JSON profiles inside: ${folderPath}`);
            return;
        }

        // 2. Map file targets to combine all templates natively into one single global payload array
        const allShipsRawData = await Promise.all(
            jsonFiles.map(async (fileName: string) => {
                const filePath = path.join(folderPath, fileName);
                const fileContent: string = await fs.readFile(filePath, 'utf8');
                return JSON.parse(fileContent) as ShipAsset[];
            })
        );
        const unifiedShipsData: ShipAsset[] = allShipsRawData.flat();

        // 3. Grab the clean pool assignment configuration json directly
        console.log(`[Ship-Crafting-Pool Seed] Loading target settings via matrix blueprint: ${craftConfigPath}`);
        const craftConfigFileContent: string = await fs.readFile(craftConfigPath, 'utf8');

        // 4. Delegate parsed buffers to clean runtime execution blocks
        await seedShipCraftingPoolFromJSON(craftConfigFileContent, unifiedShipsData);
        console.log('[Ship-Crafting-Pool Seed] Ship crafting pool databases successfully brought online!');

    } catch (error) {
        console.error('[Ship-Crafting-Pool Seed] Process run thread encountered a critical error:', error);
        throw error;
    }
}