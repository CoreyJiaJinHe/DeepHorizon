import * as fs from "fs/promises";
import * as path from "path";
import { db } from "../client"; // Adjust path to your Drizzle client instance
import { dropPools, dropPoolItems, worldStageNodeDrops, shipTemplates } from "../schema"; // Adjust path to your schema file
import {eq, and, inArray} from "drizzle-orm"
// Type definitions to enforce type safety on the incoming JSON structure
interface JsonDropPoolItem {
    targetType: "single_ship" | "ship_class";
    shipTemplateCode?: string;
    shipClass?: string;
    weight: number;
}

interface JsonDropPool {
    name: string;
    items: JsonDropPoolItem[];
}

interface JsonNodeRoute {
    worldTemplateId: number;
    worldStageId: number;
    worldStageNodeId: number;
    routes: {
        minRank: "S" | "A" | "B" | "C";
        dropPoolName: string;
    }[];
}

export interface DropPoolSeedPayload {
    dropPools: JsonDropPool[];
    nodeRoutingRules: JsonNodeRoute[];
}

export async function executeDropPoolSeed(payload: DropPoolSeedPayload): Promise<void> {
    try {
        console.log("Starting drop pool matrix seeding execution...");

        // 1. Collect all single_ship template codes present in the file to run a batch lookup
        const templateCodesToLookup = new Set<string>();
        for (const pool of payload.dropPools) {
            for (const item of pool.items) {
                if (item.targetType === "single_ship" && item.shipTemplateCode) {
                    templateCodesToLookup.add(item.shipTemplateCode);
                }
            }
        }

        // Create a fast runtime dictionary mapping code string -> integer ID
        const codeToIdMap = new Map<string, number>();
        if (templateCodesToLookup.size > 0) {
            const foundTemplates = await db
                .select({ id: shipTemplates.id, code: shipTemplates.code })
                .from(shipTemplates)
                .where(inArray(shipTemplates.code, Array.from(templateCodesToLookup)));
            
            for (const t of foundTemplates) {
                codeToIdMap.set(t.code, t.id);
            }
        }

        // Run the seeding routines inside an atomic database transaction
        await db.transaction(async (tx) => {
            const poolNameToIdMap = new Map<string, number>();

            // PHASE 1 & 2: Provision Pools and load polymorphic Drop Items
            for (const poolData of payload.dropPools) {
                console.log(`Syncing pool container: "${poolData.name}"`);

                let poolId: number;

                const [upsertedPool] = await tx
                    .insert(dropPools)
                    .values({ name: poolData.name })
                    .onConflictDoUpdate({
                        target: dropPools.name,
                        set: { name: poolData.name }
                    })
                    .returning({ id: dropPools.id });

                // Hardening guard: If returning array is blank due to an existing collision state signature
                if (!upsertedPool) {
                    const [existingPool] = await tx
                        .select({ id: dropPools.id })
                        .from(dropPools)
                        .where(eq(dropPools.name, poolData.name));
                    
                    if (!existingPool) {
                        throw new Error(`Critical Seed Failure: Container pool "${poolData.name}" could not be created or located.`);
                    }
                    poolId = existingPool.id;
                } else {
                    poolId = upsertedPool.id;
                }
                poolNameToIdMap.set(poolData.name, poolId);

                // Clear out legacy configured drop items to prevent dirty re-seed state accumulations
                await tx.delete(dropPoolItems).where(eq(dropPoolItems.dropPoolId, upsertedPool.id));

                const itemsToInsert = poolData.items.map((item) => {
                let resolvedTemplateId: number | null = null;

                if (item.targetType === "single_ship") {
                    if (!item.shipTemplateCode) throw new Error(`Pool "${poolData.name}" item is missing shipTemplateCode.`);
                    resolvedTemplateId = codeToIdMap.get(item.shipTemplateCode) ?? null;
                    if (!resolvedTemplateId) {
                        throw new Error(`Seeding aborted: Ship template code "${item.shipTemplateCode}" was not found in database. Run ship seed first.`);
                    }
                }

                return {
                    dropPoolId: poolId, // Bound safely via structural fallback variable
                    targetType: item.targetType,
                    shipTemplateId: resolvedTemplateId,
                    shipClass: item.targetType === "ship_class" ? item.shipClass : null,
                    weight: item.weight
                };
            });

            if (itemsToInsert.length > 0) {
                await tx.insert(dropPoolItems).values(itemsToInsert);
            }
        }

            // PHASE 3: Map drop pools to the stage nodes via battle ranks
            for (const nodeRule of payload.nodeRoutingRules) {
                console.log(`Syncing battle rank drop routes for Node ID: ${nodeRule.worldStageNodeId}`);

                // Clean existing rank routing rows for this specific node context to allow fresh idempotent overrides
                await tx.delete(worldStageNodeDrops).where(
                    and(
                        eq(worldStageNodeDrops.worldTemplateId, nodeRule.worldTemplateId),
                        eq(worldStageNodeDrops.worldStageId, nodeRule.worldStageId),
                        eq(worldStageNodeDrops.worldStageNodeId, nodeRule.worldStageNodeId)
                    )
                );

                const routesToInsert = nodeRule.routes.map((route) => {
                    const matchedPoolId = poolNameToIdMap.get(route.dropPoolName);
                    if (!matchedPoolId) {
                        throw new Error(`Routing configuration refers to unmapped drop pool name: "${route.dropPoolName}"`);
                    }

                    return {
                        worldTemplateId: nodeRule.worldTemplateId,
                        worldStageId: nodeRule.worldStageId,
                        worldStageNodeId: nodeRule.worldStageNodeId,
                        minRank: route.minRank,
                        dropPoolId: matchedPoolId
                    };
                });

                if (routesToInsert.length > 0) {
                    await tx.insert(worldStageNodeDrops).values(routesToInsert);
                }
            }
        });

        console.log("Drop pools matrix seeding completed successfully.");
    } catch (error) {
        console.error("Drop pool seeding failed execution:");
        console.error(error);
        throw error;
    }
}

// export async function runSeedFromFile(relativeOrAbsolutePath: string): Promise<void> {
//     try {
//         const resolvedPath = path.resolve(relativeOrAbsolutePath);
//         console.log(`Reading seed file from: ${resolvedPath}`);
        
//         const rawContent = await fs.readFile(resolvedPath, "utf-8");
//         const parsedData: DropPoolSeedPayload = JSON.parse(rawContent);

//         await executeDropPoolSeed(parsedData);
//     } catch (error) {
//         console.error(`Failed to execute seed from file path: ${relativeOrAbsolutePath}`);
//         throw error;
//     }
// }