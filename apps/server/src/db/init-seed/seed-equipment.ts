

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
    equipmentTemplates,
    equipmentTemplateUpgradeCosts,
    equipmentTemplateStats,
    // equipmentTemplateTags,
    equipmentTemplateUpgradeStats,
    equipmentTagEnum,
    equipmentBehaviorKeyEnum,
    equipmentRangeEnum,
    equipmentSpeedEnum,
    equipmentTemplateUpgradeFodderCosts,
    equipmentEvolutions,
    equipmentRecipes,
    shipNationalityEnum as nationalityEnum
} from "../schema";
import { db } from "../client"
import { eq, notInArray, sql } from "drizzle-orm"



// export async function seedEquipment() {

//     // 3) Seed a small equipment template set.
//     await db.insert(equipmentTemplates).values([
//         {
//             code: "aux_log_drum_canister",
//             name: "Drum Canister",
//             description: "Auxiliary logistics equipment",
//             type: "auxiliary",
//             rarity: 2,
//             behaviorKey: "none",
//             nationality: "Unknown",
//             maxUpgradeLevel: 0,
//             isAbyssalGear: false,
//             isCraftable: true
//         },
//         {
//             code: "aux_con_basic_repair_team",
//             name: "Basic Repair Team",
//             description: "Emergency repair consumable",
//             type: "special",
//             rarity: 3,
//             behaviorKey: "none",
//             nationality: "Unknown",
//             maxUpgradeLevel: 0,
//             isAbyssalGear: false,
//             isCraftable: false
//         },
//         {
//             //Old code is 127mm_twin_gun
//             //New code:
//             code: "wpn_dd_127mm_twin",
//             name: "12.7cm Twin Gun Mount",
//             description: "Upgradeable starter main gun",
//             type: "main_gun_small",
//             rarity: 2,
//             behaviorKey: "none",
//             nationality: "Japan",
//             maxUpgradeLevel: 10,
//             isAbyssalGear: false,
//             isCraftable: true
//         },
//         {
//             // 🌟 NEW MODEL: The upgraded variant of the gun above
//             code: "wpn_dd_127mm_twin_mk2",
//             name: "12.7cm Twin Gun Mount Mk2",
//             description: "Advanced tracking anti-air dual purpose variant.",
//             type: "main_gun_small",
//             rarity: 3,
//             behaviorKey: "none",
//             nationality: "Japan",
//             maxUpgradeLevel: 10,
//             isAbyssalGear: false,
//             isCraftable: false // 🌟 Cannot be directly crafted from components; must be evolved!
//         },
//         {
//             code: "wpn_ac_type0_fighter",
//             name: "Type Zero Fighter",
//             description: "Basic Airplane Fighter",
//             type: "fighter",
//             rarity: 2,
//             behaviorKey: "initial_air_battle",
//             nationality: "Japan",
//             maxUpgradeLevel: 10,
//             isAbyssalGear: false,
//             isCraftable: true
//         },
//         {
//             code: "wpn_aby_127mm_single",
//             name: "Abyssal 12.7cm Single Gun Mount",
//             description: "A Basic Enemy main gun",
//             type: "main_gun_small",
//             rarity: 1,
//             behaviorKey: "none",
//             nationality: "Abyssal",
//             maxUpgradeLevel: 10,
//             isAbyssalGear: true,
//             isCraftable: false
//         }
//     ]).onConflictDoUpdate({ 
//         target: equipmentTemplates.code,
//         set: syncColumnsOnConflict(equipmentTemplates, ['code', 'createdAt'])
//     });
// }

export async function seedEquipmentEvolution() {
    // --- Link the Evolution Bridge ---
    // const baseGun = await db.query.equipmentTemplates.findFirst({
    //     where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin")
    // });
    // const mk2Gun = await db.query.equipmentTemplates.findFirst({
    //     where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin_mk2")
    // });

    await db.insert(equipmentEvolutions).values({
        sourceEquipmentTemplateCode: "wpn_dd_127mm_twin",
        targetEquipmentTemplateCode: "wpn_dd_127mm_twin_mk2"
    }).onConflictDoNothing();
}

export async function seedEquipmentTemplateStats() {
    // const twinGun = await db.query.equipmentTemplates.findFirst({
    //     where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin"),
    // });
    // if (!twinGun) throw new Error("Seed equipment template missing: wpn_dd_127mm_twin");

    await db.insert(equipmentTemplateStats).values([
        { equipmentTemplateCode: "wpn_dd_127mm_twin", statKey: "firepower", statValue: 2 },
        { equipmentTemplateCode: "wpn_dd_127mm_twin", statKey: "aa", statValue: 1 },
    ]).onConflictDoUpdate({
        target: [equipmentTemplateStats.equipmentTemplateCode, equipmentTemplateStats.statKey],
        set: {
            statValue: sql`excluded.stat_value`
        }
    });
}

export async function seedEquipmentImprovement() {
    // const twinGun = await db.query.equipmentTemplates.findFirst({
    //     where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin"),
    // });
    // const mk2Gun = await db.query.equipmentTemplates.findFirst({
    //     where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin_mk2"),
    // });

    // if (!twinGun || !mk2Gun) {
    //     throw new Error("Seed components required for upgrade costs are missing!");
    // }

    // 1. Seed standard material resource costs
    await db.insert(equipmentTemplateUpgradeCosts).values([
        { equipmentTemplateCode: "wpn_dd_127mm_twin", upgradeLevel: 1, resourceType: "fuel", amount: 30 },
        { equipmentTemplateCode: "wpn_dd_127mm_twin", upgradeLevel: 1, resourceType: "steel", amount: 40 },

        { equipmentTemplateCode: "wpn_dd_127mm_twin_mk2", upgradeLevel: 7, resourceType: "fuel", amount: 50 },
        { equipmentTemplateCode: "wpn_dd_127mm_twin_mk2", upgradeLevel: 7, resourceType: "steel", amount: 80 },
    ]).onConflictDoUpdate({
        target: [
            equipmentTemplateUpgradeCosts.equipmentTemplateCode, 
            equipmentTemplateUpgradeCosts.upgradeLevel, 
            equipmentTemplateUpgradeCosts.resourceType
        ],
        set: {
            amount: sql`excluded.amount`
        }
    });

    // 2. Seed the fodder duplicate gear cost constraint
    await db.insert(equipmentTemplateUpgradeFodderCosts).values({
        equipmentTemplateCode: "wpn_dd_127mm_twin_mk2",
        upgradeLevel: 7,
        fodderEquipmentTemplateCode: "wpn_dd_127mm_twin", 
        quantity: 1
    }).onConflictDoNothing();
}



//JSON Importer
export interface JsonCraftingRecipe {
    fuel?: number;
    ammo?: number;
    steel?: number;
    bauxite?: number;
}

export interface JsonEquipmentUpgradeStep {
    levels: string | number; //Can now receive "7-9", "10", or raw 1
    stats?: Record<string, number>;
    costs?: Record<string, number>;
    fodderCosts?: Record<string, number>; // Maps fodder code string -> quantity needed
}

export interface JsonEquipmentItem {
    code: string;
    name: string;
    description: string;
    rarity: number;
    serviceYear?: number;
    type?: typeof equipmentTagEnum.enumValues[number]; // Item override (e.g., if groups bundle multiple types)
    isCraftable?: boolean;
    isAbyssalGear?: boolean;     // Item override
    maxUpgradeLevel?: number;    // Item override
    statMultiplierPerLevel?: number;
    behaviorKey?: typeof equipmentBehaviorKeyEnum.enumValues[number];           // Item override
    nationality?: string;        // Item override
    stats: Record<string, number>;
    recipe?: JsonCraftingRecipe;
    upgrades?: JsonEquipmentUpgradeStep[];
}

export interface UnifiedJsonEquipmentGroup {
    groupCode: string;
    type: typeof equipmentTagEnum.enumValues[number];
    behaviorKey?: typeof equipmentBehaviorKeyEnum.enumValues[number];
    range?: typeof equipmentRangeEnum.enumValues[number];
    speed?: typeof equipmentSpeedEnum.enumValues[number];
    serviceYear: number; // Group baseline technology era
    nationality: typeof nationalityEnum.enumValues[number]; // Faction default for everything in this family block
    items: JsonEquipmentItem[];
    evolutionLinks?: { from: string; to: string }[];
}


export async function seedEquipmentFromUnifiedJSON(jsonContent: string) {
    const rawData = JSON.parse(jsonContent) as UnifiedJsonEquipmentGroup[];

    console.log("🛠️  Compiling hardware armory matrices...");


    // =========================================================================
    // STEP A: COLLECT ALL ACTIVE ITEM CODES FROM THE INCOMING JSON
    // =========================================================================
    const activeItemCodes: string[] = [];
    for (const group of rawData) {
        for (const item of group.items) {
            activeItemCodes.push(item.code);
        }
    }

    // A memory registry tracking code string -> auto-incremented database ID
    const codeToIdMap: Record<string, number> = {};

    // ==========================================
    // STAGE 1: INGEST IDENTITIES, STATS, & RECIPES
    // ==========================================
    for (const group of rawData) {
        for (const item of group.items) {
            // Resolve nationality: use item override if present, otherwise group level default
            // Context fallbacks: prioritize item attributes, drop back to group definitions
            const resolvedNationality = item.nationality ?? group.nationality;
            const resolvedType = item.type ?? group.type;
            const resolvedBehavior = item.behaviorKey ?? group.behaviorKey ?? "none";
            const resolvedMaxLevel = item.maxUpgradeLevel ?? 10;
            const resolvedIsAbyssal = item.isAbyssalGear ?? false;
            const resolvedMultiplier = item.statMultiplierPerLevel ?? 0;

            // 🌟 Tech Generation Era Fallback mapping
            const resolvedYear = item.serviceYear ?? group.serviceYear ?? 1900;

            // 1. Instantiate or synchronize primary gear record
            const [inserted] = await db.insert(equipmentTemplates).values({
                code: item.code,
                name: item.name,
                description: item.description,
                type: resolvedType,
                rarity: item.rarity,
                behaviorKey: resolvedBehavior,
                range: group.range,
                speed: group.speed,
                serviceYear: resolvedYear, // 🌟 Saves tech generation directly to DB index
                nationality: resolvedNationality as any,
                isCraftable: item.isCraftable ?? true,
                isAbyssalGear: resolvedIsAbyssal,
                maxUpgradeLevel: resolvedMaxLevel,
                statMultiplierPerLevel: resolvedMultiplier,
            }).onConflictDoUpdate({
                target: equipmentTemplates.code,
                set: syncColumnsOnConflict(equipmentTemplates, ['code'])
            }).returning({ code: equipmentTemplates.code });

            // throw new Error(`
            // ============================================================
            // 🚨 INJECTED DIAGNOSTIC SNAPSHOT
            // ============================================================
            // Item Code Being Processed: "${item.code}"
            // Returned ID from Database:  ${inserted?.id}
            // Type of Returned ID:       ${typeof inserted?.id}
            // Is item.recipe defined?:   ${!!item.recipe}
            // ============================================================
            //         `);
            if (!inserted) {
                throw new Error(`Critical Seed Failure: Database failed to return a valid mapping for item code '${item.code}'`);
            }
            // 2. Extract and flush baseline stats configuration
            const baseStatsRows = Object.entries(item.stats || {}).map(([key, val]) => ({
                equipmentTemplateCode: inserted.code,
                statKey: key as any,
                statValue: val
            }));
            if (baseStatsRows.length > 0) {
                await db.insert(equipmentTemplateStats)
                    .values(baseStatsRows)
                    .onConflictDoUpdate({
                        // Target matching the base stats primary key structure
                        target: [
                            equipmentTemplateStats.equipmentTemplateCode,
                            equipmentTemplateStats.statKey
                        ],
                        set: syncColumnsOnConflict(equipmentTemplateStats, ['equipmentTemplateCode', 'statKey'])
                    });
            }

            // 3. Handle flat crafting recipes if item is craftable
            if (item.isCraftable && item.recipe) {
                await db.insert(equipmentRecipes).values({
                    equipmentTemplateCode: inserted.code,
                    fuel: item.recipe.fuel ?? 0,
                    ammo: item.recipe.ammo ?? 0,
                    steel: item.recipe.steel ?? 0,
                    bauxite: item.recipe.bauxite ?? 0,
                }).onConflictDoUpdate({
                    target: equipmentRecipes.equipmentTemplateCode,
                    set: syncColumnsOnConflict(equipmentRecipes, ['equipmentTemplateCode'])
                });
            }
        }
    }


    // ==========================================
    // STAGE 2: INGEST LEVEL COSTS AND FODDER REQS
    // ==========================================
    for (const group of rawData) {
        for (const item of group.items) {
            const resolvedMaxLevel = item.maxUpgradeLevel ?? 10;
            // PROACTIVE GUARD: Skip immediately if item has no upgrades array or can't be leveled up
            if (!item.upgrades || resolvedMaxLevel === 0) continue;

            for (const step of item.upgrades) {
                // Parse out target integers from string designations ("7-9" -> [7, 8, 9])
                const targetLevels: number[] = [];
                const rangeStr = String(step.levels);

                if (rangeStr.includes("-")) {
                    const [start, end] = rangeStr.split("-").map(Number);
                    for (let l = start; l <= end; l++) {
                        targetLevels.push(l);
                    }
                } else {
                    targetLevels.push(Number(rangeStr));
                }

                // Loop through and automatically clone configurations down onto every single matching level row
                for (const level of targetLevels) {
                    // Boundary constraint verification
                    if (level > resolvedMaxLevel) continue;

                    // Ingest level-specific statistical jumps
                    if (step.stats) {
                        const upgradeStatRows = Object.entries(step.stats).map(([k, v]) => ({
                            equipmentTemplateCode: item.code,
                            upgradeLevel: level,
                            statKey: k as any,
                            statDelta: v
                        }));
                        await db.insert(equipmentTemplateUpgradeStats)
                            .values(upgradeStatRows)
                            .onConflictDoUpdate({
                                // Target matching the upgrade stats primary key structure
                                target: [
                                    equipmentTemplateUpgradeStats.equipmentTemplateCode,
                                    equipmentTemplateUpgradeStats.upgradeLevel,
                                    equipmentTemplateUpgradeStats.statKey
                                ],
                                set: syncColumnsOnConflict(equipmentTemplateUpgradeStats, ['equipmentTemplateCode', 'upgradeLevel', 'statKey'])
                            });
                    }

                    // Ingest raw materials
                    // Ingest raw materials
                    if (step.costs) {
                        const costRows = Object.entries(step.costs).map(([res, amt]) => ({
                            equipmentTemplateCode: item.code,
                            upgradeLevel: level,
                            resourceType: res as any,
                            amount: amt
                        }));
                        await db.insert(equipmentTemplateUpgradeCosts)
                            .values(costRows)
                            .onConflictDoUpdate({
                                // Match the 3-column composite key signature
                                target: [
                                    equipmentTemplateUpgradeCosts.equipmentTemplateCode,
                                    equipmentTemplateUpgradeCosts.upgradeLevel,
                                    equipmentTemplateUpgradeCosts.resourceType
                                ],
                                set: syncColumnsOnConflict(equipmentTemplateUpgradeCosts, ['equipmentTemplateCode', 'upgradeLevel', 'resourceType'])
                            });
                    }

                    // Ingest inventory item fodder tracking rules
                    if (step.fodderCosts) {
                        for (const [fodderCode, quantity] of Object.entries(step.fodderCosts)) {
                            await db.insert(equipmentTemplateUpgradeFodderCosts).values({
                                equipmentTemplateCode: item.code,
                                upgradeLevel: level,
                                fodderEquipmentTemplateCode: fodderCode,
                                quantity: quantity
                            }).onConflictDoNothing();
                        }
                    }
                }
            }
        }
    }

    // ==========================================
    // STAGE 3: INGEST THE NON-LINEAR BRIDGE LINKS
    // ==========================================
    console.log("🔗 Connecting armory upgrade evolution bridges...");
    for (const group of rawData) {
        if (!group.evolutionLinks) continue;

        for (const link of group.evolutionLinks) {
            // Write connection relationship natively to our flexible bridge mapping matrix
            await db.insert(equipmentEvolutions).values({
                sourceEquipmentTemplateCode: link.from,
                targetEquipmentTemplateCode: link.to
            }).onConflictDoNothing();
        }
    }


    // =========================================================================
    // STEP B: PRUNE CODES THAT DISAPPEARED FROM THE INCOMING JSON FILE
    // =========================================================================
    if (activeItemCodes.length > 0) {
        console.log("🧹 Pruning orphaned equipment templates from database...");
        await db.delete(equipmentTemplates)
            .where(notInArray(equipmentTemplates.code, activeItemCodes));
    }

    console.log("✅ Armory components successfully synchronized via bridge mappings!");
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

        const filePath = path.resolve(envPath);
        console.log(`[Seed] Reading equipment seed data from: ${filePath}`);

        const jsonContent = await fs.readFile(filePath, 'utf8');
        await seedEquipmentFromUnifiedJSON(jsonContent);

        console.log('[Seed] Equipment database successfully seeded!');
    } catch (error) {
        console.error('[Seed] Failed to seed equipment database:', error);
        throw error;
    }
}