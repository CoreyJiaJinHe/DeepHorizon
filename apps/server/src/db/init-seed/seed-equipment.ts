import { db } from "../client";
import { notInArray } from "drizzle-orm";
import {
    equipmentTemplates,
    equipmentRecipes,
    equipmentEvolutions,
    equipmentEvolutionFodderCosts,
    equipmentTemplateUpgradeFodderCosts,
    type StatMilestone,
    type UpgradeTierRequirement,
    type ResourceCostsMap,
    type EquipmentStatKey,
    allResourceTypes,
    equipmentBehaviorKeyEnum,
    equipmentRangeEnum,
    equipmentSpeedEnum,
    equipmentStatKeyEnum,
    equipmentTagEnum,
    nationalityEnum
} from "../schema";
import {syncColumnsOnConflict} from "./utils"
export type StatKey = typeof equipmentStatKeyEnum.enumValues[number];
export type ResourceKey = typeof allResourceTypes.enumValues[number];

// JSON Importer Interfaces
export interface JsonCraftingRecipe extends Partial<Record<ResourceKey, number>> {}
export interface JsonFodderCostEntry {
    fromLevel: number;
    toLevel: number;
    fodderEquipmentTemplateCode: string;
    quantity: number;
}

export interface JsonEquipmentUpgradeStep {
    levels: string | number; // "1-5", "10", or 1
    stats?: Partial<Record<StatKey, number>>;
    costs?: Partial<Record<ResourceKey, number>>;
    fodderCosts?: Record<string, number> | JsonFodderCostEntry[]; // Maps fodder code string -> quantity needed
}

export interface JsonEquipmentItem {
    code: string;
    name: string;
    description: string;
    rarity: number;
    serviceYear?: number;
    type?: (typeof equipmentTagEnum.enumValues)[number]; // Item override
    isCraftable?: boolean;
    isAbyssalGear?: boolean; // Item override
    maxUpgradeLevel?: number; // Item override
    statMultiplierPerLevel?: number;
    behaviorKey?: (typeof equipmentBehaviorKeyEnum.enumValues)[number]; // Item override
    nationality?: string; // Item override
    stats: Record<string, number>;
    recipe?: JsonCraftingRecipe;
    upgrades?: JsonEquipmentUpgradeStep[];
}

export interface JsonEvolutionFodderCost {
    fodderEquipmentTemplateCode: string;
    quantity: number;
}

export interface JsonEvolutionLink {
    from: string;
    to: string;
    resourceCosts?: Partial<Record<ResourceKey, number>>;
    fodderCosts?: JsonEvolutionFodderCost[];
}

export interface UnifiedJsonEquipmentGroup {
    groupCode: string;
    type: (typeof equipmentTagEnum.enumValues)[number];
    behaviorKey?: (typeof equipmentBehaviorKeyEnum.enumValues)[number];
    range?: (typeof equipmentRangeEnum.enumValues)[number];
    speed?: (typeof equipmentSpeedEnum.enumValues)[number];
    serviceYear: number; // Group baseline technology era
    nationality: (typeof nationalityEnum.enumValues)[number]; // Faction default
    items: JsonEquipmentItem[];
    evolutionLinks?: JsonEvolutionLink[];
}

/**
 * Utility to map "1-9", "10", or "3,6,9" designations into flat level arrays
 */
function parseTargetLevels(levelsInput: string | number): number[] {
    const targetLevels: number[] = [];
    const inputStr = String(levelsInput).trim();

    if (inputStr.includes("-")) {
        const [start, end] = inputStr.split("-").map(Number);
        for (let l = start; l <= end; l++) targetLevels.push(l);
    } else if (inputStr.includes(",")) {
        targetLevels.push(...inputStr.split(",").map(Number));
    } else {
        const lvl = Number(inputStr);
        if (!isNaN(lvl)) targetLevels.push(lvl);
    }

    return targetLevels;
}

export async function seedEquipmentFromUnifiedJSON(jsonContent: string) {
    const rawData = JSON.parse(jsonContent) as UnifiedJsonEquipmentGroup[];

    console.log("🛠️ Compiling hardware armory matrices...");
    const activeItemCodes: string[] = [];

    // Batch registries for relational tables
    const upgradeFodderToInsert: {
        equipmentTemplateCode: string;
        fromLevel: number;
        toLevel: number;
        fodderEquipmentTemplateCode: string;
        quantity: number;
    }[] = [];

    const evolutionsToInsert: {
        sourceEquipmentTemplateCode: string;
        targetEquipmentTemplateCode: string;
        resourceCosts: ResourceCostsMap;
        fodderCosts?: JsonEvolutionFodderCost[];
    }[] = [];

    // ==========================================
    // STAGE 1: INGEST TEMPLATES & MAP EVOLUTIONS
    // ==========================================
    for (const group of rawData) {
        for (const item of group.items) {
            const generatedCode =
                !item.code || item.code === "" || item.code === group.groupCode
                    ? group.groupCode
                    : `${group.groupCode}_${item.code}`;

            activeItemCodes.push(generatedCode);

            const resolvedNationality = item.nationality ?? group.nationality;
            const resolvedType = item.type ?? group.type;
            const resolvedBehavior = item.behaviorKey ?? group.behaviorKey ?? "none";
            const resolvedMaxLevel = item.maxUpgradeLevel ?? 10;
            const resolvedIsAbyssal = item.isAbyssalGear ?? false;
            const resolvedMultiplier = item.statMultiplierPerLevel ?? 0;
            const resolvedYear = item.serviceYear ?? group.serviceYear ?? 1900;

            // 1. Transform raw JSON upgrade steps into structured JSONB arrays
            const statMilestones: StatMilestone[] = [];
            const upgradeTiers: UpgradeTierRequirement[] = [];

            if (item.upgrades && resolvedMaxLevel > 0) {
                for (const step of item.upgrades) {
                    const targetLevels = parseTargetLevels(step.levels);
                    if (targetLevels.length === 0) continue;

                    const validLevels = targetLevels.filter((lvl) => lvl <= resolvedMaxLevel);
                    if (validLevels.length === 0) continue;
                    const minLvl = Math.min(...validLevels);
                    const maxLvl = Math.max(...validLevels);

                    // Capture Stat Milestones per target level
                    if (step.stats) {
                        for (const lvl of validLevels) {
                            statMilestones.push({
                                level: lvl,
                                stats: step.stats as Partial<Record<EquipmentStatKey, number>>,
                            });
                        }
                    }

                    // Capture Resource Upgrade Costs using range buckets
                    if (step.costs && Object.keys(step.costs).length > 0) {
                        upgradeTiers.push({
                            fromLevel: minLvl > 1 ? minLvl - 1 : 1,
                            toLevel: maxLvl,
                            resourceCosts: step.costs as ResourceCostsMap,
                        });
                    }

                    // Collect Linear Upgrade Fodder Gear Requirements
                    if (step.fodderCosts) {
                        if (Array.isArray(step.fodderCosts)) {
                            for (const fodderEntry of step.fodderCosts) {
                                upgradeFodderToInsert.push({
                                    equipmentTemplateCode: generatedCode,
                                    fromLevel: fodderEntry.fromLevel,
                                    toLevel: fodderEntry.toLevel,
                                    fodderEquipmentTemplateCode: fodderEntry.fodderEquipmentTemplateCode,
                                    quantity: fodderEntry.quantity,
                                });
                            }
                        } else if (typeof step.fodderCosts === "object") {
                            for (const [fodderCode, qty] of Object.entries(step.fodderCosts)) {
                                upgradeFodderToInsert.push({
                                    equipmentTemplateCode: generatedCode,
                                    fromLevel: minLvl,
                                    toLevel: maxLvl,
                                    fodderEquipmentTemplateCode: fodderCode,
                                    quantity: qty,
                                });
                            }
                        }
                    }
                }
            }

            // 2. Insert or Update Primary Equipment Record
            const [inserted] = await db
                .insert(equipmentTemplates)
                .values({
                    code: generatedCode,
                    name: item.name,
                    description: item.description,
                    type: resolvedType,
                    rarity: item.rarity,
                    behaviorKey: resolvedBehavior,
                    range: group.range,
                    speed: group.speed,
                    serviceYear: resolvedYear,
                    nationality: resolvedNationality as any,
                    isCraftable: item.isCraftable ?? false,
                    isAbyssalGear: resolvedIsAbyssal,
                    maxUpgradeLevel: resolvedMaxLevel,
                    statMultiplierPerLevel: resolvedMultiplier,
                    baseStats: item.stats || {},
                    statMilestones: statMilestones,
                    upgradeTiers: upgradeTiers,
                })
                .onConflictDoUpdate({
                    target: equipmentTemplates.code,
                    set: syncColumnsOnConflict(equipmentTemplates, ["code"]),
                })
                .returning({ code: equipmentTemplates.code });

            if (!inserted) {
                throw new Error(
                    `Seed Failure: Database failed to return a valid mapping for item code '${item.code}'`
                );
            }

            // 3. Crafting Recipes
            if (item.isCraftable && item.recipe && Object.keys(item.recipe).length > 0) {
                await db
                    .insert(equipmentRecipes)
                    .values({
                        equipmentTemplateCode: inserted.code,
                        costs: item.recipe as ResourceCostsMap,
                    })
                    .onConflictDoUpdate({
                        target: equipmentRecipes.equipmentTemplateCode,
                        set: syncColumnsOnConflict(equipmentRecipes, ["equipmentTemplateCode"]),
                    });
            }
        }

        // Collect Level 10 Branching Evolutions
        if (group.evolutionLinks) {
            for (const link of group.evolutionLinks) {
                const resolveLinkCode = (token: string) => {
                    if (token.startsWith(group.groupCode)) return token;
                    return !token || token === group.groupCode
                        ? group.groupCode
                        : `${group.groupCode}_${token}`;
                };

                evolutionsToInsert.push({
                    sourceEquipmentTemplateCode: resolveLinkCode(link.from),
                    targetEquipmentTemplateCode: resolveLinkCode(link.to),
                    resourceCosts: (link.resourceCosts as ResourceCostsMap) ?? {},
                    fodderCosts: link.fodderCosts,
                });
            }
        }
    }

    // ==========================================
    // STAGE 2: EXECUTE BATCH WRITES FOR RELATIONAL TABLES
    // ==========================================
    if (upgradeFodderToInsert.length > 0) {
        await db
            .insert(equipmentTemplateUpgradeFodderCosts)
            .values(upgradeFodderToInsert)
            .onConflictDoNothing();
    }

    // Process Evolution Transitions and associated Fodder Costs
    if (evolutionsToInsert.length > 0) {
        const evolutionFodderToInsert: {
            evolutionId: number;
            fodderEquipmentTemplateCode: string;
            quantity: number;
        }[] = [];

        for (const evo of evolutionsToInsert) {
            const [upsertedEvo] = await db
                .insert(equipmentEvolutions)
                .values({
                    sourceEquipmentTemplateCode: evo.sourceEquipmentTemplateCode,
                    targetEquipmentTemplateCode: evo.targetEquipmentTemplateCode,
                    resourceCosts: evo.resourceCosts,
                })
                .onConflictDoUpdate({
                    target: [
                        equipmentEvolutions.sourceEquipmentTemplateCode,
                        equipmentEvolutions.targetEquipmentTemplateCode,
                    ],
                    set: syncColumnsOnConflict(equipmentEvolutions, [
                        "sourceEquipmentTemplateCode",
                        "targetEquipmentTemplateCode",
                    ]),
                })
                .returning({ id: equipmentEvolutions.id });

            if (upsertedEvo && evo.fodderCosts && evo.fodderCosts.length > 0) {
                for (const fodder of evo.fodderCosts) {
                    evolutionFodderToInsert.push({
                        evolutionId: upsertedEvo.id,
                        fodderEquipmentTemplateCode: fodder.fodderEquipmentTemplateCode,
                        quantity: fodder.quantity,
                    });
                }
            }
        }

        if (evolutionFodderToInsert.length > 0) {
            await db
                .insert(equipmentEvolutionFodderCosts)
                .values(evolutionFodderToInsert)
                .onConflictDoNothing();
        }
    }

    // ==========================================
    // STAGE 3: CLEANUP REMOVED RECORDS
    // ==========================================
    if (activeItemCodes.length > 0) {
        await db
            .delete(equipmentTemplates)
            .where(notInArray(equipmentTemplates.code, activeItemCodes));
    }

    console.log("✅ Armory components and evolution links successfully synchronized!");
}

import { promises as fs } from 'fs';
import * as path from 'path';

export async function seedEquipmentDatabase() {
    try {
        const envPath = process.env.EQUIPMENT_DATA_PATH;

        if (!envPath) {
            throw new Error(
                'Missing required environment variable: EQUIPMENT_DATA_PATH. ' +
                'Please set this to the absolute path of your equipment-unified.json file.'
            );
        }

        const filePath = path.join(envPath, 'equipment-unified.json');
        console.log(`[Seed] Reading equipment seed data from: ${filePath}`);

        const jsonContent = await fs.readFile(filePath, 'utf8');
        await seedEquipmentFromUnifiedJSON(jsonContent);

        console.log('[Seed] Equipment database successfully seeded!');
    } catch (error) {
        console.error('[Seed] Failed to seed equipment database:', error);
        throw error;
    }
}

// import { ensureUser, syncColumnsOnConflict } from "./seed-index";
// import {
//     equipmentTemplates,
//     equipmentTemplateUpgradeCosts,
//     equipmentTemplateStats,
//     // equipmentTemplateTags,
//     equipmentTemplateUpgradeStats,
//     equipmentTagEnum,
//     equipmentBehaviorKeyEnum,

//     equipmentStatKeyEnum,
//     allResourceTypes,

//     equipmentRangeEnum,
//     equipmentSpeedEnum,
//     equipmentTemplateUpgradeFodderCosts,
//     equipmentEvolutions,
//     equipmentRecipes,
//     nationalityEnum as nationalityEnum
// } from "../schema";
// import { db } from "../client"
// import { eq, notInArray, sql } from "drizzle-orm"


// export type StatKey = typeof equipmentStatKeyEnum.enumValues[number];
// export type ResourceKey = typeof allResourceTypes.enumValues[number];

// //JSON Importer
// export interface JsonCraftingRecipe extends Partial<Record<ResourceKey, number>> {}
// //Partial<Record<OtherResource, number>> {}
// //If I want to insert other costs.


// export interface JsonEquipmentUpgradeStep {
//     levels: string | number; //Can now receive "7-9", "10", or raw 1
//     stats?: Partial<Record<StatKey, number>>
//     costs?: Record<ResourceKey, number>;
//     fodderCosts?: Record<string, number>; // Maps fodder code string -> quantity needed
// }

// export interface JsonEquipmentItem {
//     code: string;
//     name: string;
//     description: string;
//     rarity: number;
//     serviceYear?: number;
//     type?: typeof equipmentTagEnum.enumValues[number]; // Item override (e.g., if groups bundle multiple types)
//     isCraftable?: boolean;
//     isAbyssalGear?: boolean;     // Item override
//     maxUpgradeLevel?: number;    // Item override
//     statMultiplierPerLevel?: number;
//     behaviorKey?: typeof equipmentBehaviorKeyEnum.enumValues[number];           // Item override
//     nationality?: string;        // Item override
//     stats: Record<string, number>;
//     recipe?: JsonCraftingRecipe;
//     upgrades?: JsonEquipmentUpgradeStep[];
// }

// export interface UnifiedJsonEquipmentGroup {
//     groupCode: string;
//     type: typeof equipmentTagEnum.enumValues[number];
//     behaviorKey?: typeof equipmentBehaviorKeyEnum.enumValues[number];
//     range?: typeof equipmentRangeEnum.enumValues[number];
//     speed?: typeof equipmentSpeedEnum.enumValues[number];
//     serviceYear: number; // Group baseline technology era
//     nationality: typeof nationalityEnum.enumValues[number]; // Faction default for everything in this family block
//     items: JsonEquipmentItem[];
//     evolutionLinks?: { from: string; to: string }[];
// }
// /**
//  * Utility to map "1-9", "10", or "3,6,9" designations into flat iterable milestones
//  */
// function parseTargetLevels(levelsInput: string | number): number[] {
//     const targetLevels: number[] = [];
//     const inputStr = String(levelsInput).trim();

//     if (inputStr.includes('-')) {
//         const [start, end] = inputStr.split('-').map(Number);
//         for (let l = start; l <= end; l++) targetLevels.push(l);
//     } else if (inputStr.includes(',')) {
//         targetLevels.push(...inputStr.split(',').map(Number));
//     } else {
//         const lvl = Number(inputStr);
//         if (!isNaN(lvl)) targetLevels.push(lvl);
//     }

//     return targetLevels;
// }


// export async function seedEquipmentFromUnifiedJSON(jsonContent: string) {
//     const rawData = JSON.parse(jsonContent) as UnifiedJsonEquipmentGroup[];

//     console.log("🛠️  Compiling hardware armory matrices...");
//     const activeItemCodes: string[] = [];

//     // Batch accumulation registries
//     const statsToInsert: any[] = [];
//     const upgradeStatsToInsert: any[] = [];
//     const upgradeCostsToInsert: any[] = [];
//     const upgradeFodderToInsert: any[] = [];
//     const evolutionsToInsert: any[] = [];

//     // ==========================================
//     // STAGE 1: INGEST IDENTITIES, STATS, & RECIPES
//     // ==========================================
//     for (const group of rawData) {
//         for (const item of group.items) {
//             // Handle singletons gracefully: if item.code is empty, use the groupCode as-is.
//             // Otherwise, construct the variant by appending the suffix.
//             const generatedCode = !item.code || item.code === "" || item.code === group.groupCode
//                 ? group.groupCode
//                 : `${group.groupCode}_${item.code}`;
//             activeItemCodes.push(generatedCode);
//             // Resolve nationality: use item override if present, otherwise group level default
//             // Context fallbacks: prioritize item attributes, drop back to group definitions
//             const resolvedNationality = item.nationality ?? group.nationality;
//             const resolvedType = item.type ?? group.type;
//             const resolvedBehavior = item.behaviorKey ?? group.behaviorKey ?? "none";
//             const resolvedMaxLevel = item.maxUpgradeLevel ?? 10;
//             const resolvedIsAbyssal = item.isAbyssalGear ?? false;
//             const resolvedMultiplier = item.statMultiplierPerLevel ?? 0;

//             // 🌟 Tech Generation Era Fallback mapping
//             const resolvedYear = item.serviceYear ?? group.serviceYear ?? 1900;

//             // 1. Instantiate or synchronize primary gear record
//             const [inserted] = await db.insert(equipmentTemplates).values({
//                 code: generatedCode, // Using our newly composed global templateCode
//                 name: item.name,
//                 description: item.description,
//                 type: resolvedType,
//                 rarity: item.rarity,
//                 behaviorKey: resolvedBehavior,
//                 range: group.range,
//                 speed: group.speed,
//                 serviceYear: resolvedYear,
//                 nationality: resolvedNationality as any,
//                 isCraftable: item.isCraftable ?? false,
//                 isAbyssalGear: resolvedIsAbyssal,
//                 maxUpgradeLevel: resolvedMaxLevel,
//                 statMultiplierPerLevel: resolvedMultiplier,
//             }).onConflictDoUpdate({
//                 target: equipmentTemplates.code,
//                 set: syncColumnsOnConflict(equipmentTemplates, ['code'])
//             }).returning({ code: equipmentTemplates.code });
//             // throw new Error(`
//             // ============================================================
//             // 🚨 INJECTED DIAGNOSTIC SNAPSHOT
//             // ============================================================
//             // Item Code Being Processed: "${item.code}"
//             // Returned ID from Database:  ${inserted?.id}
//             // Type of Returned ID:       ${typeof inserted?.id}
//             // Is item.recipe defined?:   ${!!item.recipe}
//             // ============================================================
//             //         `);
            
//             if (!inserted) throw new Error(`Seed Failure: Database failed to return a valid mapping for item code'${item.code}'`);

//             // 2. Base Stats Buffering
//             for (const [key, val] of Object.entries(item.stats || {})) {
//                 statsToInsert.push({
//                     equipmentTemplateCode: inserted.code,
//                     statKey: key as StatKey, // Safely casted via derived DB type
//                     statValue: val
//                 });
//             }

//             // 3. Flat Blueprints
//             if (item.isCraftable && item.recipe) {
//                 await db.insert(equipmentRecipes).values({
//                     equipmentTemplateCode: inserted.code,
//                     fuel: item.recipe.fuel ?? 0,
//                     ammo: item.recipe.ammo ?? 0,
//                     steel: item.recipe.steel ?? 0,
//                     bauxite: item.recipe.bauxite ?? 0,
//                     rareEarths: item.recipe.rare_earths ?? 0
//                 }).onConflictDoUpdate({
//                     target: equipmentRecipes.equipmentTemplateCode,
//                     set: syncColumnsOnConflict(equipmentRecipes, ['equipmentTemplateCode'])
//                 });
//             }
            
//             // ==========================================
//             // STAGE 2: INGEST LEVEL COSTS AND FODDER REQS
//             // ==========================================
//             // 4. Upgrades & Milestones Step Multi-Mapping
//             if (item.upgrades && resolvedMaxLevel > 0) {
                
//                 for (const step of item.upgrades) {
//                     const targetLevels = parseTargetLevels(step.levels);

//                     for (const lvl of targetLevels) {
//                         // Loop through and automatically clone configurations down onto every single matching level row
//                         if (lvl > resolvedMaxLevel) continue;

//                         if (step.stats) {
//                             for (const [k, v] of Object.entries(step.stats)) {
//                                 upgradeStatsToInsert.push({
//                                     equipmentTemplateCode: generatedCode,
//                                     upgradeLevel: lvl,
//                                     statKey: k as StatKey,
//                                     statDelta: v
//                                 });
//                             }
//                         }

//                         if (step.costs) {
//                             for (const [res, amt] of Object.entries(step.costs)) {
//                                 upgradeCostsToInsert.push({
//                                     equipmentTemplateCode: generatedCode,
//                                     upgradeLevel: lvl,
//                                     resourceType: res as ResourceKey,
//                                     amount: amt
//                                 });
//                             }
//                         }

//                             // Ingest inventory item fodder tracking rules
//                             if (step.fodderCosts) {
//                             for (const [fodderCode, qty] of Object.entries(step.fodderCosts)) {
//                                 upgradeFodderToInsert.push({
//                                     equipmentTemplateCode: generatedCode,
//                                     upgradeLevel: lvl,
//                                     fodderEquipmentTemplateCode: fodderCode, // Fodder keys must be provided as full generated strings in JSON
//                                     quantity: qty
//                                 });
//                             }
//                         }
//                     }
//                 }
//             }
//         }

//         // Implicit Evolution Links (Locked automatically from Max Level 10)
//         if (group.evolutionLinks) {
//             for (const link of group.evolutionLinks) {
//                 // Helper to determine if the string is already a fully qualified code or just a suffix
//                 const resolveLinkCode = (token: string) => {
//                     // If it already contains the group code prefix, use it. Otherwise, qualify it.
//                     if (token.startsWith(group.groupCode)) return token;
//                     return !token || token === group.groupCode ? group.groupCode : `${group.groupCode}_${token}`;
//                 };

//                 evolutionsToInsert.push({
//                     sourceEquipmentTemplateCode: resolveLinkCode(link.from), //Full strings are expected in json, but we can do without.
//                     targetEquipmentTemplateCode: resolveLinkCode(link.to)
//                 });
//             }
//         }
//     }

//     // ==========================================
//     // STAGE 2: EXECUTE OPTIMIZED BATCHED WRITES
//     // ==========================================
//     if (statsToInsert.length > 0) {
//         await db.insert(equipmentTemplateStats).values(statsToInsert).onConflictDoUpdate({
//             target: [equipmentTemplateStats.equipmentTemplateCode, equipmentTemplateStats.statKey],
//             set: syncColumnsOnConflict(equipmentTemplateStats, ['equipmentTemplateCode', 'statKey'])
//         });
//     }

//     if (upgradeStatsToInsert.length > 0) {
//         await db.insert(equipmentTemplateUpgradeStats).values(upgradeStatsToInsert).onConflictDoUpdate({
//             target: [equipmentTemplateUpgradeStats.equipmentTemplateCode, equipmentTemplateUpgradeStats.upgradeLevel, equipmentTemplateUpgradeStats.statKey],
//             set: syncColumnsOnConflict(equipmentTemplateUpgradeStats, ['equipmentTemplateCode', 'upgradeLevel', 'statKey'])
//         });
//     }

//     if (upgradeCostsToInsert.length > 0) {
//         await db.insert(equipmentTemplateUpgradeCosts).values(upgradeCostsToInsert).onConflictDoUpdate({
//             target: [equipmentTemplateUpgradeCosts.equipmentTemplateCode, equipmentTemplateUpgradeCosts.upgradeLevel, equipmentTemplateUpgradeCosts.resourceType],
//             set: syncColumnsOnConflict(equipmentTemplateUpgradeCosts, ['equipmentTemplateCode', 'upgradeLevel', 'resourceType'])
//         });
//     }

//     if (upgradeFodderToInsert.length > 0) {
//         await db.insert(equipmentTemplateUpgradeFodderCosts).values(upgradeFodderToInsert).onConflictDoNothing();
//     }

//     if (evolutionsToInsert.length > 0) {
//         await db.insert(equipmentEvolutions).values(evolutionsToInsert).onConflictDoNothing();
//     }

//     // ==========================================
//     // STAGE 3: CLEANUP REMOVED RECORDS
//     // ==========================================
//     //Remove this if we ever split up equipment-unified.json.
//     if (activeItemCodes.length > 0) {
//         await db.delete(equipmentTemplates).where(notInArray(equipmentTemplates.code, activeItemCodes));
//     }

//     console.log("✅ Armory components successfully synchronized via dynamic enum typing!");
// }
