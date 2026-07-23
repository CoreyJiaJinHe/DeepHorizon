import { db } from "../client";
import { notInArray } from "drizzle-orm";
import {
    equipmentTemplates,
    equipmentRecipes,
    equipmentEvolutions,
    equipmentTemplateUpgradeFodderCosts,
    type StatMilestone,
    type UpgradeTierRequirement,
    type ResourceCostRequirement,
    type EquipmentStatKey,
    
} from "./equipment-v2"; // Adjust this import path if needed
import {allResourceTypes,
    equipmentBehaviorKeyEnum,
    equipmentRangeEnum,
    equipmentSpeedEnum,
    equipmentStatKeyEnum,
    equipmentTagEnum,
    nationalityEnum} from "../schema/enums"
import {syncColumnsOnConflict} from "../init-seed/utils"
export type StatKey = typeof equipmentStatKeyEnum.enumValues[number];
export type ResourceKey = typeof allResourceTypes.enumValues[number];

// JSON Importer Interfaces
export interface JsonCraftingRecipe extends Partial<Record<ResourceKey, number>> {}

export interface JsonEquipmentUpgradeStep {
    levels: string | number; // "1-5", "10", or 1
    stats?: Partial<Record<StatKey, number>>;
    costs?: Partial<Record<ResourceKey, number>>;
    fodderCosts?: Record<string, number>; // Maps fodder code string -> quantity needed
}

export interface JsonEquipmentItem {
    code: string;
    name: string;
    description: string;
    rarity: number;
    serviceYear?: number;
    type?: typeof equipmentTagEnum.enumValues[number];
    isCraftable?: boolean;
    isAbyssalGear?: boolean;
    maxUpgradeLevel?: number;
    statMultiplierPerLevel?: number;
    behaviorKey?: typeof equipmentBehaviorKeyEnum.enumValues[number];
    nationality?: string;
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
    serviceYear: number;
    nationality: typeof nationalityEnum.enumValues[number];
    items: JsonEquipmentItem[];
    evolutionLinks?: { from: string; to: string }[];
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

    // Batch registries for remaining relational tables
    const upgradeFodderToInsert: any[] = [];
    const evolutionsToInsert: any[] = [];

    // ==========================================
    // STAGE 1: INGEST TEMPLATES (WITH JSONB DATA) & RECIPES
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
                    if (step.costs) {
                        const resourceCosts: ResourceCostRequirement[] = Object.entries(step.costs).map(
                            ([res, amt]) => ({
                                resourceType: res as ResourceKey,
                                amount: amt as number,
                            })
                        );

                        if (resourceCosts.length > 0) {
                            const minLvl = Math.min(...validLevels);
                            const maxLvl = Math.max(...validLevels);

                            upgradeTiers.push({
                                fromLevel: minLvl > 1 ? minLvl - 1 : 1,
                                toLevel: maxLvl,
                                resourceCosts,
                            });
                        }
                    }

                    // Collect Fodder Gear Requirements for separate relational insert
                    if (step.fodderCosts) {
                        for (const lvl of validLevels) {
                            for (const [fodderCode, qty] of Object.entries(step.fodderCosts)) {
                                upgradeFodderToInsert.push({
                                    equipmentTemplateCode: generatedCode,
                                    upgradeLevel: lvl,
                                    fodderEquipmentTemplateCode: fodderCode,
                                    quantity: qty,
                                });
                            }
                        }
                    }
                }
            }

            // 2. Insert or Update Primary Equipment Record (Includes JSONB Columns)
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

            // 3. Crafting Recipes (Mapped to JSONB costs array)
            if (item.isCraftable && item.recipe) {
                const recipeCosts: ResourceCostRequirement[] = Object.entries(item.recipe).map(
                    ([res, amt]) => ({
                        resourceType: res as ResourceKey,
                        amount: amt as number,
                    })
                );

                await db
                    .insert(equipmentRecipes)
                    .values({
                        equipmentTemplateCode: inserted.code,
                        costs: recipeCosts,
                    })
                    .onConflictDoUpdate({
                        target: equipmentRecipes.equipmentTemplateCode,
                        set: syncColumnsOnConflict(equipmentRecipes, ["equipmentTemplateCode"]),
                    });
            }
        }

        // Collect Level 10 Evolutions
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

    if (evolutionsToInsert.length > 0) {
        await db
            .insert(equipmentEvolutions)
            .values(evolutionsToInsert)
            .onConflictDoNothing();
    }

    // ==========================================
    // STAGE 3: CLEANUP REMOVED RECORDS
    // ==========================================
    if (activeItemCodes.length > 0) {
        await db
            .delete(equipmentTemplates)
            .where(notInArray(equipmentTemplates.code, activeItemCodes));
    }

    console.log("✅ Armory components successfully synchronized via JSONB structure!");
}