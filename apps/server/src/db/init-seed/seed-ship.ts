
import { syncColumnsOnConflict } from "./utils";
import {
    shipTemplates,
    shipTemplateEquipmentSlots,
    shipLevelExpThresholds,
    equipmentTemplates,
    equipmentTagEnum,
    shipTypeEnum,
    shipEquipmentRestrictions,
    //allResourceTypes,
    ResourceTypeEnum,
    classEvolutionRules,
    templateEvolutionRules
} from "../schema";
import { db } from "../client";
import { sql, inArray } from "drizzle-orm";
import { promises as fs } from 'fs';
import path from 'path';
// -------------------------------------------------------------------------
// 1. Interfaces & Types
// -------------------------------------------------------------------------
// export type ResourceTypeEnum = (typeof allResourceTypes.enumValues)[number];
// export type JsonEvolutionCost = Partial<Record<ResourceTypeEnum, number>>;
// export interface JsonEvolutionCostItem { resourceType: ResourceTypeEnum; amount: number; }
// export type RawEvolutionCosts = JsonEvolutionCost | JsonEvolutionCostItem[];

// export interface JsonSlotAssignment { slotIndex: number; equipmentCode: string; }
// 1. Mandatory Baseline Combat & Cap Stats (Required for DB Root Instantiation)
// export interface BaseStatBlock {
//   hp: number;
//   firepower: number;
//   torpedo: number;
//   aa: number;
//   armor: number;
//   evasion: number;
//   asw: number;
//   los: number;
//   luck: number;
//   airplaneCount: number;
//   capFirepower: number;
//   capTorpedo: number;
//   capAA: number;
//   capArmor: number;
//   capEvasion: number;
//   capASW: number;
//   capLOS: number;
//   capLuck: number;
// }

// 2. Partial Stat Overrides (Used ONLY for Tiers, Variants, and Evolutions)
// export type StatBlock = Partial<BaseStatBlock>;

// 3. Shared Custom Evolution Structure
// export interface CustomEvolutionDefinition {
//   tierIndex: number;
//   toClassName?: string;
//   toVariantName?: string;
//   toSuffix?: string;
//   toLaunchYear?: number;
//   toNationality?: (typeof nationalityEnum.enumValues)[number];
//   requiredShipLevel?: number;
//   evolutionCosts?: RawEvolutionCosts;
//   statOverrides?: StatBlock;
//   defaultEquipmentSlots?: JsonSlotAssignment[];
//   allowedEquipmentTypes?: (typeof equipmentTagEnum.enumValues)[number][];
//   comment?: string;
// }

// 4. Base Class Tier Definition
// export interface TierDefinition {
//   tierIndex: number;
//   suffix: string;
//   launchYearFallback: number;
//   requiredShipLevel?: number;
//   evolutionCosts?: RawEvolutionCosts;
//   statOverrides?: StatBlock;
//   defaultEquipmentSlots?: JsonSlotAssignment[];
//   allowedEquipmentTypes?: (typeof equipmentTagEnum.enumValues)[number][];
//   comment?: string;
// }

// 5. Ship Variant Definition
// export interface VariantDefinition {
//   name: string;
//   launchYear: number;
//   suffix?: string;
//   nationality?: (typeof nationalityEnum.enumValues)[number];
//   statOverrides?: StatBlock;
//   allowedEquipmentTypes?: (typeof equipmentTagEnum.enumValues)[number][];
//   defaultEquipmentSlots?: JsonSlotAssignment[];
//   evolutionCosts?: RawEvolutionCosts;
//   customEvolutions?: CustomEvolutionDefinition[];
//   disabledTiers?: number[];
//   tierLaunchYears?: Record<string, number>;
// }

// 6. Complete Root Entity Contract
// export interface UnifiedShipJsonClass extends BaseStatBlock {
//   // DB Primary Identification & Enums
//   shipClass: string;
//   shipType: (typeof shipTypeEnum.enumValues)[number];
//   nationality: (typeof nationalityEnum.enumValues)[number];
//   launchYear: number;
//   rarity: number;
//   slotCount: number;

//   // Logistics & Mobility
//   speed: (typeof shipSpeedEnum.enumValues)[number];
//   range: (typeof shipRangeEnum.enumValues)[number];
//   totalFuel: number;
//   totalAmmo: number;
//   weight: number;

//   // Base Equipment & Setup
//   allowedEquipmentTypes: (typeof equipmentTagEnum.enumValues)[number][];
//   defaultEquipmentSlots?: JsonSlotAssignment[];

//   // Optional Metadata & Root Evolutions
//   isBaseForm?: boolean;
//   evolutionCosts?: RawEvolutionCosts;

//   // Progression Networks
//   tiers?: TierDefinition[];
//   globalCustomEvolutions?: CustomEvolutionDefinition[];
//   variants?: VariantDefinition[];
// }
import { JsonEvolutionCost, JsonSlotAssignment, UnifiedShipJsonClass, ClassTierDefinition } from '@deephorizon/shared'

export interface FlatShipExtraction {
    modelRow: typeof shipTemplates.$inferInsert;
    equipmentSlots: JsonSlotAssignment[];
    allowedEquipmentTypes: (typeof equipmentTagEnum.enumValues)[number][];
}

// -------------------------------------------------------------------------
// 2. Helpers & Utility Compilers
// -------------------------------------------------------------------------
export function deriveDbCode(nation: string, rawName: string, year: number, suffix?: string): string {
    const slug = (str: string) => str.toLowerCase().replace(/[\s-]/g, "_");
    const cleanSuffix = suffix && suffix.trim() ? slug(suffix.trim()) : "base";
    return `${slug(nation)}_${slug(rawName)}_${year}_${cleanSuffix}`;
}

export function normalizeCosts(costs: any): JsonEvolutionCost | undefined {
    if (!costs) return undefined;
    if (Array.isArray(costs)) {
        return costs.reduce((acc, item) => {
            if (item.resourceType && item.amount !== undefined) acc[item.resourceType as ResourceTypeEnum] = item.amount;
            return acc;
        }, {} as JsonEvolutionCost);
    }
    return costs;
}

export function resolveEvolutionCosts(
    targetTierIndex: number,
    explicitCosts: any, variantCosts: any, globalTiers: any[] | undefined
): JsonEvolutionCost {
    const normExplicit = normalizeCosts(explicitCosts);
    const normVariant = normalizeCosts(variantCosts);
    const hasKeys = (obj?: JsonEvolutionCost): obj is JsonEvolutionCost => !!obj && Object.keys(obj).length > 0;

    if (hasKeys(normExplicit)) return normExplicit;
    if (hasKeys(normVariant)) return normVariant;

    const matchingGlobalTier = globalTiers?.find((t) => t.tierIndex === targetTierIndex);
    const normGlobalTierCosts = normalizeCosts(matchingGlobalTier?.evolutionCosts);
    if (hasKeys(normGlobalTierCosts)) return normGlobalTierCosts;

    const fallbackAmounts: Record<number, number> = { 1: 100, 2: 500, 3: 1000, 4: 1500, 5: 3000 };
    const amount = fallbackAmounts[targetTierIndex] ?? 3000;
    return { fuel: amount, steel: amount, ammo: amount, bauxite: amount };
}
// Strict type checker to protect against bad user inputs
function isValidStatValue(val: any): boolean {
    if (val === undefined || val === null) return false;
    
    // Handles numeric stats (HP, firepower, speed index, etc.)
    if (typeof val === 'number') {
        return !isNaN(val) && isFinite(val) && val >= 0;
    }
    
    // Handles string enums (speed, range, etc.)
    if (typeof val === 'string') {
        return val.trim().length > 0;
    }
    
    return true;
}

// Cascading Waterfall Helper
function resolveStatWaterfall(sources: any[], key: string, fallback: any): any {
    for (const src of sources) {
        if (src && src[key] !== undefined) return src[key];
    }
    return fallback;
}

const STAT_KEYS = [
    'totalFuel', 'totalAmmo', 'weight', 'rarity', 'slotCount', 'speed', 'range',
    'hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck',
    'capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'
];

export function flattenUnifiedJsonToModels(classesList: UnifiedShipJsonClass[]): FlatShipExtraction[] {
    const extractions: FlatShipExtraction[] = [];

    for (const classNode of classesList) {
        const activeTiers = classNode.tiers?.length ? classNode.tiers : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {}, requiredShipLevel: 1 }];
        const activeVariants = classNode.variants?.length ? classNode.variants : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];

        for (const variant of activeVariants) {
            const localCustomTierIndices = variant.customEvolutions?.map(e => e.tierIndex) || [];
            // const globalCustomTierIndices = classNode.globalCustomEvolutions?.map(e => e.tierIndex) || [];
            
            const allTierIndices = Array.from(new Set([
                ...activeTiers.map(t => t.tierIndex),
                // ...globalCustomTierIndices,
                ...localCustomTierIndices
            ])).sort((a, b) => a - b);

            for (const currentTierIndex of allTierIndices) {
                const cutOffTier = variant.disabledTiers?.length ? Math.min(...variant.disabledTiers) : null;
                if (cutOffTier !== null && currentTierIndex >= cutOffTier) continue;

                const globalTier = activeTiers.find(t => t.tierIndex === currentTierIndex);
                // const globalCustomMutation = classNode.globalCustomEvolutions?.find(e => e.tierIndex === currentTierIndex);
                const specificMutation = variant.customEvolutions?.find(e => e.tierIndex === currentTierIndex);

                const dynamicChain = [
                    specificMutation?.statOverrides, 
                    // globalCustomMutation?.statOverrides, 
                    globalTier?.statOverrides, 
                    variant, 
                    classNode
                ];

                const finalNation = variant.nationality ?? classNode.nationality;
                // const finalSuffix = specificMutation?.toSuffix ?? globalCustomMutation?.toSuffix ?? globalTier?.suffix ?? "";
                const finalSuffix = specificMutation?.toSuffix ?? globalTier?.suffix ?? "";
                const computedName = finalSuffix.trim() ? `${variant.name} ${finalSuffix.trim()}` : variant.name;
                // const resolvedComment = specificMutation?.comment ?? globalCustomMutation?.comment ?? (globalTier as any)?.comment ?? null;
                const resolvedComment = specificMutation?.comment ?? (globalTier as any)?.comment ?? null;

                let computedLaunchYear = currentTierIndex === 1 
                    ? (variant.launchYear ?? classNode.launchYear) 
                    : (globalTier?.launchYearFallback ?? variant.launchYear ?? classNode.launchYear);
                
                // computedLaunchYear = specificMutation?.toLaunchYear ?? globalCustomMutation?.toLaunchYear ?? variant.tierLaunchYears?.[String(currentTierIndex)] ?? computedLaunchYear;
                computedLaunchYear = specificMutation?.toLaunchYear ?? variant.tierLaunchYears?.[currentTierIndex] ?? computedLaunchYear;

                const resolvedStats: any = {};
                for (const key of STAT_KEYS) {
                    resolvedStats[key] = resolveStatWaterfall(dynamicChain, key, (classNode as any)[key]);
                }
                resolvedStats.airplaneCount = resolveStatWaterfall(
                    [specificMutation?.statOverrides, globalTier?.statOverrides, variant],
                    // [specificMutation?.statOverrides, globalCustomMutation?.statOverrides, globalTier?.statOverrides, variant],
                    'airplaneCount',
                    classNode.airplaneCount ?? 0
                );

                const computedSlots = variant.defaultEquipmentSlots 
                    ?? specificMutation?.defaultEquipmentSlots 
                    // ?? globalCustomMutation?.defaultEquipmentSlots 
                    ?? globalTier?.defaultEquipmentSlots 
                    ?? classNode.defaultEquipmentSlots 
                    ?? [];

                const isBaseForm = classNode.isBaseForm !== undefined 
                    ? classNode.isBaseForm 
                    : (currentTierIndex === 1 && !specificMutation);
                    // : (currentTierIndex === 1 && !specificMutation && !globalCustomMutation);

                const fallbackDescription = `The historical ${classNode.shipClass}-class ${classNode.shipType}, ${computedName}.`;

                extractions.push({
                    modelRow: {
                        templateType: "friendly",
                        code: deriveDbCode(finalNation, variant.name, computedLaunchYear, finalSuffix),
                        name: computedName,
                        launchYear: computedLaunchYear,
                        tier: currentTierIndex,
                        nationality: finalNation,
                        shipClass: classNode.shipClass,
                        shipType: classNode.shipType,
                        description: resolvedComment?.trim() ? resolvedComment : fallbackDescription,
                        isBaseForm,
                        ...resolvedStats,
                    },
                    equipmentSlots: computedSlots,
                    allowedEquipmentTypes: specificMutation?.allowedEquipmentTypes 
                        ?? globalTier?.allowedEquipmentTypes 
                        ?? variant.allowedEquipmentTypes 
                        ?? classNode.allowedEquipmentTypes 
                        ?? []
                });
            }
        }
    }
    return extractions;
}

// -------------------------------------------------------------------------
// 3. Main Seed Pipeline
// -------------------------------------------------------------------------
export async function seedShipGrowth() {
    const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
    let cumulativeExp = 0n;
    
    for (let level = 1; level <= 150; level++) {
        const required = level === 150 ? 0n : BigInt(100 + (level * 20));
        expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
        cumulativeExp += required;
    }

    await db.insert(shipLevelExpThresholds)
        .values(expRows)
        .onConflictDoUpdate({
            target: [shipLevelExpThresholds.level], 
            set: syncColumnsOnConflict(shipLevelExpThresholds, ['level', 'createdAt']) 
        });
}

export async function seedShipFromJSON(fileContent: string) {
    const masterJsonList = JSON.parse(fileContent) as UnifiedShipJsonClass[];
    console.log(`⚓ Compiling unified ship ledger...`);

    const extractions = flattenUnifiedJsonToModels(masterJsonList);

    const gearRows = await db.select({ code: equipmentTemplates.code }).from(equipmentTemplates);
    const validGearCodes = new Set<string>(gearRows.map((r) => r.code));

    console.log(`🚀 Bulk upserting ${extractions.length} ship templates...`);
    //console.table(
    //   extractions.map((e, index) => ({
    //     index,
    //     code: e.modelRow.code,
    //   }))
    // );
    // return
    // 1. BULK INSERT SHIPS
    const insertedShips = await db
        .insert(shipTemplates)
        .values(extractions.map(e => e.modelRow))
        .onConflictDoUpdate({
            target: shipTemplates.code,
            set: syncColumnsOnConflict(shipTemplates, ["id", "code"]),
        })
        .returning({
            code: shipTemplates.code,
            slotCount: shipTemplates.slotCount,
            shipType: shipTemplates.shipType,
        });

    const shipMetaMap = new Map(insertedShips.map(s => [s.code, s]));
    
    const pendingSlotsMap = new Map<string, { shipTemplateCode: string; slotIndex: number; defaultEquipmentTemplateCode: string | null }>();
    const pendingRestrictions: Array<{ shipTemplateCode: string; shipType: typeof shipTypeEnum.enumValues[number]; allowedEquipmentType: any }> = [];

    for (const item of extractions) {
        const shipCode = item.modelRow.code!;
        const meta = shipMetaMap.get(shipCode);
        if (!meta) continue;

        for (let i = 0; i < meta.slotCount; i++) {
            const assignment = item.equipmentSlots.find(s => s.slotIndex === i);
            let gearCode: string | null = null;

            if (assignment) {
                if (validGearCodes.has(assignment.equipmentCode)) {
                    gearCode = assignment.equipmentCode;
                } else {
                    console.warn(`⚠️ Hardware key '${assignment.equipmentCode}' not found. Slot ${i} left empty on [${shipCode}].`);
                }
            }

            pendingSlotsMap.set(`${shipCode}_${i}`, {
                shipTemplateCode: shipCode,
                slotIndex: i,
                defaultEquipmentTemplateCode: gearCode,
            });
        }

        for (const tag of item.allowedEquipmentTypes) {
            pendingRestrictions.push({
                shipTemplateCode: shipCode,
                shipType: meta.shipType,
                allowedEquipmentType: tag,
            });
        }
    }

    // 2. BULK WRITE SLOTS
    if (pendingSlotsMap.size > 0) {
        console.log(`🔧 Bulk writing ${pendingSlotsMap.size} unique slot rows...`);
        await db.insert(shipTemplateEquipmentSlots)
            .values(Array.from(pendingSlotsMap.values()))
            .onConflictDoUpdate({
                target: [shipTemplateEquipmentSlots.shipTemplateCode, shipTemplateEquipmentSlots.slotIndex],
                set: { defaultEquipmentTemplateCode: sql`EXCLUDED.default_equipment_template_code` },
            });
    }

    // 3. BULK WRITE RESTRICTIONS
    if (pendingRestrictions.length > 0) {
        console.log(`🔒 Synchronizing restrictions...`);
        const templateCodesToClean = Array.from(new Set(pendingRestrictions.map(r => r.shipTemplateCode)));

        await db.delete(shipEquipmentRestrictions)
            .where(inArray(shipEquipmentRestrictions.shipTemplateCode, templateCodesToClean));

        await db.insert(shipEquipmentRestrictions).values(pendingRestrictions);
    }

    // 4. EVOLUTION RULES PROCESSING
    const pendingClassRulesMap = new Map<string, any>();
    const pendingTemplateRulesMap = new Map<string, any>();

    for (const classNode of masterJsonList) {
        const activeTiers = classNode.tiers?.length ? classNode.tiers : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {}, requiredShipLevel: 1 }];
        const activeVariants = classNode.variants?.length ? classNode.variants : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];
        const sortedTiers = [...activeTiers].sort((a, b) => a.tierIndex - b.tierIndex);

        for (let i = 0; i < sortedTiers.length - 1; i++) {
            const currentTier = sortedTiers[i];
            const nextTier = sortedTiers[i + 1];
            const costs = resolveEvolutionCosts(nextTier.tierIndex, nextTier.evolutionCosts, undefined, classNode.tiers);

            if (Object.keys(costs).length > 0) {
                const key = `${classNode.shipClass}_${currentTier.tierIndex}_${nextTier.tierIndex}`;
                pendingClassRulesMap.set(key, {
                    shipClass: classNode.shipClass,
                    fromTier: currentTier.tierIndex,
                    toTier: nextTier.tierIndex,
                    requiredShipLevel: nextTier.requiredShipLevel ?? 1,
                    toSuffix: nextTier.suffix ?? "",
                    toLaunchYearFallback: nextTier.launchYearFallback ?? classNode.launchYear,
                    costs,
                });
            }
        }

        for (const variant of activeVariants) {
            const activeCustomRules = [...(classNode.globalCustomEvolutions ?? []), ...(variant.customEvolutions ?? [])];

            for (const override of activeCustomRules) {
                const sourceTierIndex = override.tierIndex - 1;
                const prevCustom = activeCustomRules.find(r => r.tierIndex === sourceTierIndex);
                const prevGlobalTier = activeTiers.find(t => t.tierIndex === sourceTierIndex);

                if (!prevGlobalTier && !prevCustom) continue;

                let currentYear = sourceTierIndex === 1 ? (variant.launchYear ?? classNode.launchYear) : (prevGlobalTier?.launchYearFallback ?? classNode.launchYear);
                currentYear = prevCustom?.toLaunchYear ?? currentYear;

                const currentSlugYear = variant.tierLaunchYears?.[sourceTierIndex] ?? currentYear;
                const currentSuffix = prevCustom?.toSuffix ?? prevGlobalTier?.suffix ?? "";
                const currentCode = deriveDbCode(variant.nationality ?? classNode.nationality, variant.name, currentSlugYear, currentSuffix);

                const targetVariant = override.toVariantName ?? variant.name;
                const targetSuffix = override.toSuffix ?? activeTiers.find(t => t.tierIndex === override.tierIndex)?.suffix ?? "";
                const targetYear = override.toLaunchYear ?? activeTiers.find(t => t.tierIndex === override.tierIndex)?.launchYearFallback ?? currentSlugYear;
                const targetNation = (override as any).toNationality ?? classNode.nationality;
                const targetCode = deriveDbCode(targetNation, targetVariant, targetYear, targetSuffix);

                const costs = resolveEvolutionCosts(override.tierIndex, override.evolutionCosts, variant.evolutionCosts, classNode.tiers);
                const key = `${currentCode}_${targetCode}`;

                pendingTemplateRulesMap.set(key, {
                    fromTemplateCode: currentCode,
                    toTemplateCode: targetCode,
                    requiredShipLevel: override.requiredShipLevel ?? prevGlobalTier?.requiredShipLevel ?? 1,
                    costs,
                });
            }
        }
    }

    // 5. BULK WRITE CLASS RULES
    if (pendingClassRulesMap.size > 0) {
        console.log(`📉 Committing ${pendingClassRulesMap.size} class upgrade blueprints...`);
        await db.insert(classEvolutionRules)
            .values(Array.from(pendingClassRulesMap.values()))
            .onConflictDoUpdate({
                target: [classEvolutionRules.shipClass, classEvolutionRules.fromTier, classEvolutionRules.toTier],
                set: {
                    requiredShipLevel: sql`EXCLUDED.required_ship_level`,
                    toSuffix: sql`EXCLUDED.to_suffix`,
                    toLaunchYearFallback: sql`EXCLUDED.to_launch_year_fallback`,
                    costs: sql`EXCLUDED.costs`,
                },
            });
    }

    // 6. BULK WRITE TEMPLATE RULES (Safety Guard Intact)
    if (pendingTemplateRulesMap.size > 0) {
        const generatedShips = await db.select({ code: shipTemplates.code }).from(shipTemplates);
        const existingShipCodes = new Set(generatedShips.map(s => s.code));

        const validRules = Array.from(pendingTemplateRulesMap.values()).filter(rule => {
            const valid = existingShipCodes.has(rule.fromTemplateCode) && existingShipCodes.has(rule.toTemplateCode);
            if (!valid) {
                console.warn(`⚠️ Mutation link skipped: [${rule.fromTemplateCode}] -> [${rule.toTemplateCode}]. Missing target in DB.`);
            }
            return valid;
        });

        if (validRules.length > 0) {
            console.log(`🔗 Linking ${validRules.length} template mutation rules...`);
            await db.insert(templateEvolutionRules)
                .values(validRules)
                .onConflictDoUpdate({
                    target: [templateEvolutionRules.fromTemplateCode, templateEvolutionRules.toTemplateCode],
                    set: {
                        requiredShipLevel: sql`EXCLUDED.required_ship_level`,
                        costs: sql`EXCLUDED.costs`,
                    },
                });
        }
    }
    console.log("✅ Fleet sync completed in batch mode!");
}


export async function seedShipDatabase() {
    try {
        const envPath = process.env.SHIP_DATA_PATH;

        if (!envPath) {
            throw new Error('Missing required environment variable: SHIP_DATA_PATH.');
        }

        const folderPath = path.resolve(envPath);
        console.log(`[Seed] Scanning directory for ship data: ${folderPath}`);

        // 1. Get all file names inside the directory
        const allFiles = await fs.readdir(folderPath);

        // 2. Filter out anything that isn't a .json file
        const jsonFiles = allFiles.filter(file => file.endsWith('.json'));

        if (jsonFiles.length === 0) {
            console.warn(`[Seed] No JSON files found in ${folderPath}`);
            return;
        }
        
        // 3. Read and parse ALL files simultaneously in parallel
        const allShipsData = await Promise.all(
            jsonFiles.map(async (fileName) => {
                const filePath = path.join(folderPath, fileName);
                const fileContent = await fs.readFile(filePath, 'utf8');
                return JSON.parse(fileContent);
            })
        );

        // Flatten the array in case some files contain arrays and others are single objects
        // const rawClasses = allShipsData.flat();

        // Extract only the relevant properties needed for ship template flattening
        // const classesList: any[] = rawClasses.map(cls => ({
        //     shipClass: cls.shipClass,
        //     shipType: cls.shipType,
        //     nationality: cls.nationality,
        //     launchYear: cls.launchYear,
        //     isBaseForm: cls.isBaseForm,
        //     tiers: cls.tiers?.map((t: any) => ({
        //         tierIndex: t.tierIndex,
        //         suffix: t.suffix,
        //         launchYearFallback: t.launchYearFallback
        //     })),
        //     variants: cls.variants?.map((v: any) => ({
        //         name: v.name,
        //         nationality: v.nationality,
        //         launchYear: v.launchYear,
        //         tierLaunchYears: v.tierLaunchYears,
        //         disabledTiers: v.disabledTiers,
        //         customEvolutions: v.customEvolutions?.map((ce: any) => ({
        //             tierIndex: ce.tierIndex,
        //             toSuffix: ce.toSuffix,
        //             toLaunchYear: ce.toLaunchYear,
        //         }))
        //     })),
        // }));
        // console.log(JSON.stringify(classesList, null, 2));

        // console.log(allShipsData)
        // // 4. Combine the data into one single payload
         const unifiedShipsData = allShipsData.flat(); 
        // console.log(unifiedShipsData)
        // return 
        // console.log(`[Seed] Successfully merged ${jsonFiles.length} files. Total ships to seed: ${unifiedShipsData.length}`);
        
        // 5. Convert back to text payload string to maintain step execution bindings
        const stringifiedPayload = JSON.stringify(unifiedShipsData);
        await seedShipFromJSON(stringifiedPayload);
        console.log('[Seed] Ship database successfully seeded!');

    } catch (error) {
        console.error('[Seed] Failed to seed ship database:', error);
        throw error;
    }
}







































// import { syncColumnsOnConflict } from "./seed-index";
// import {
//     shipTemplates,
//     shipTemplateEquipmentSlots,
//     shipLevelExpThresholds,
//     equipmentTemplates,
//     equipmentTagEnum,
//     shipTypeEnum, 
//     shipSpeedEnum, 
//     shipRangeEnum,
//     nationalityEnum,
//     shipEquipmentRestrictions,
    
//     classEvolutionRules,
//     classEvolutionCosts,
//     templateEvolutionRules,
//     templateEvolutionCosts,
    
//     resourceTypes
// } from "../schema";

// import { db } from "../client"
// import { eq, sql,InferInsertModel, inArray  } from "drizzle-orm"


// export async function seedShipGrowth() {
//     const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
//     let cumulativeExp = 0n;
    
//     for (let level = 1; level <= 150; level += 1) {
//         const required = level === 150 ? 0n : BigInt(100 + (level * 20));
//         expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
//         cumulativeExp += required;
//     }
//     await db
//         .insert(shipLevelExpThresholds)
//         .values(expRows)
//         .onConflictDoUpdate({
//             // 1. Target must be the unique identifier/primary key
//             target: [shipLevelExpThresholds.level], 
//             // 2. Pass the dynamic object directly to 'set'
//             set: syncColumnsOnConflict(shipLevelExpThresholds, ['level', 'createdAt']) 
//         });
// }

// function getGenericFallbackCosts(tierIndex: number): JsonEvolutionCost[] {
//     const costMap: Record<number, number> = {
//         1: 100,
//         2: 500,
//         3: 1000,
//         4: 1500,
//         5: 3000
//     };
//     // Default to 3000 if tier is somehow greater than 5
//     const amount = costMap[tierIndex] ?? 3000; 

//     return [
//         { resourceType: "fuel", amount },
//         { resourceType: "steel", amount },
//         { resourceType: "ammo", amount },
//         { resourceType: "bauxite", amount }
//     ];
// }

// export function resolveEvolutionCosts(
//     targetTierIndex: number,
//     explicitCosts: JsonEvolutionCost[] | undefined,
//     variantCosts: JsonEvolutionCost[] | undefined,
//     globalTiers: any[] | undefined,
// ): JsonEvolutionCost[] {
//     // 1. If explicitly defined on the mutation/tier itself, use it
//     if (explicitCosts && explicitCosts.length > 0) return explicitCosts;

//     // 2. Fall back to Variant-level overrides if defined
//     if (variantCosts && variantCosts.length > 0) return variantCosts;

//     // 3. Fall back to Global Tier definitions matching this specific target index
//     const matchingGlobalTier = globalTiers?.find(t => t.tierIndex === targetTierIndex);
//     if (matchingGlobalTier?.evolutionCosts && matchingGlobalTier.evolutionCosts.length > 0) {
//         return matchingGlobalTier.evolutionCosts;
//     }

//     // 5. Absolute fallback: Generic hardcoded structural tier costs
//     return getGenericFallbackCosts(targetTierIndex);
// }


// export interface JsonSlotAssignment {
//     slotIndex: number;
//     equipmentCode: string;
// }

// export interface JsonEvolutionCost {
//     resourceType: typeof resourceTypes.enumValues[number];
//     amount: number;
// }

// export interface StatBlock {
//     rarity?: number;
//     slotCount?: number;
//     speed?: typeof shipSpeedEnum.enumValues[number];
//     range?: typeof shipRangeEnum.enumValues[number];
//     totalFuel?: number;
//     totalAmmo?: number;
//     weight?: number;
//     hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
//     capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
//     airplaneCount?: number;
// }

// //Define a lean type representing only what you actually want to type into your JSON file
// export interface UnifiedShipJsonClass {
//     shipClass: string;
//     shipType: typeof shipTypeEnum.enumValues[number];
//     nationality: typeof nationalityEnum.enumValues[number];
//     launchYear: number; // Used as fallback if variant doesn't specify one
//     rarity: number;
//     slotCount: number;
//     speed: typeof shipSpeedEnum.enumValues[number];
//     range: typeof shipRangeEnum.enumValues[number];
//     totalFuel: number;
//     totalAmmo: number;
//     weight: number;
//     isBaseForm?: boolean;
//     // Core stats block directly on the layout
//     hp: number; firepower: number; torpedo: number; aa: number; armor: number; evasion: number; asw: number; los: number; luck: number;
//     capFirepower: number; capTorpedo: number; capAA: number; capArmor: number; capEvasion: number; capASW: number; capLOS: number; capLuck: number;
//     airplaneCount: number;
    
//     allowedEquipmentTypes: typeof equipmentTagEnum.enumValues[number][];
//     defaultEquipmentSlots?: JsonSlotAssignment[];

//     // ==========================================
//     // Global Modification Blueprints
//     // ==========================================
//     tiers?: {
//         tierIndex: number;
//         suffix: string;
//         launchYearFallback: number;
//         requiredShipLevel?: number;
//         evolutionCosts?: JsonEvolutionCost[];
//         statOverrides: StatBlock;
//         defaultEquipmentSlots?: JsonSlotAssignment[];
//         allowedEquipmentTypes?: typeof equipmentTagEnum.enumValues[number][];
//         comment?: string;
//     }[];

//     globalCustomEvolutions?: {
//         tierIndex: number;
//         toClassName: string;
//         toVariantName?: string;
//         toSuffix?: string;
//         toLaunchYear?: number;
//         toNationality?: typeof nationalityEnum.enumValues[number];
//         requiredShipLevel?: number;
//         evolutionCosts?: JsonEvolutionCost[];

//         statOverrides: StatBlock;
//         defaultEquipmentSlots?: JsonSlotAssignment[];
//         comment?: string;
//     }[];

//     // Optional collection of variations / sister vessels
//     variants?: {
//         name: string;
//         launchYear: number;
//         suffix?: string; // e.g. "Mk2" or "Kai"
//         nationality?: typeof nationalityEnum.enumValues[number];
//         slotCount?: number;
//         rarity?: number;

//         totalFuel?: number;
//         totalAmmo?: number;
//         weight?: number;
//         // Optional flat stat overrides
//         hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
//         capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
//         airplaneCount?: number;

//         allowedEquipmentTypes?: typeof equipmentTagEnum.enumValues[number][]; 
//         defaultEquipmentSlots?: JsonSlotAssignment[];
//         evolutionCosts?: JsonEvolutionCost[];
//         customEvolutions?: {
//             tierIndex: number;
//             /** * Allows redirection. For example, if HMS Furious Tier 1 (Battlecruiser) 
//              * evolves into an entirely different class or archetype layout at Tier 2.
//              */
//             toClassName?: string;   // Cross-class target layout anchor
//             toVariantName?: string; // Cross-sister naming anchor
//             toSuffix?: string;      // Morph target suffix modifier
//             toLaunchYear?: number;  // Precise target timeline year overwrite
//             toNationality?: typeof nationalityEnum.enumValues[number];
//             requiredShipLevel?: number;
//             evolutionCosts?: JsonEvolutionCost[];
//             statOverrides: StatBlock;
//             defaultEquipmentSlots?: JsonSlotAssignment[];
//             allowedEquipmentTypes?: typeof equipmentTagEnum.enumValues[number][];
//             comment?: string;
//         }[];
//         // Sister-Specific Filters
//         disabledTiers?: number[];
//         tierLaunchYears?: Record<string, number>; // Maps tierIndex string keys to specific years, e.g. { "2": 1945 }
//     }[];
// }

// export interface FlatShipExtraction {
//     modelRow: typeof shipTemplates.$inferInsert;
//     equipmentSlots: JsonSlotAssignment[];
//     allowedEquipmentTypes: typeof equipmentTagEnum.enumValues[number][];
// }
// // ==========================================
// // 2. SYSTEM UTILITY COMPILERS
// // ==========================================

// /**
//  * Standard slug engine used across extraction and graph processing routines 
//  * to guarantee identical DB code strings without manual typing.
//  */
// export function deriveDbCode(nation: string, rawName: string, year: number, suffix?: string): string {
//     const slugNation = nation.toLowerCase().replace(/[\s-]/g, "_");
//     const slugName = rawName.toLowerCase().replace(/[\s-]/g, "_");
//     const cleanSuffix = suffix && suffix.trim() !== "" 
//         ? suffix.trim().toLowerCase().replace(/[\s-]/g, "_") 
//         : "base";
//     return `${slugNation}_${slugName}_${year}_${cleanSuffix}`;
// }
// /**
//  * Dynamic Waterfall Resolver: Walks down the priority chain array from highest priority to lowest
//  * and returns the first defined value for any specified stat key.
//  */
// function resolveStat<K extends keyof StatBlock>(sources: any[], key: K, fallback: any): any {
//     for (const src of sources) {
//         if (src && src[key] !== undefined) return src[key];
//     }
//     return fallback;
// }
// // Grouped keys to loop dynamically out of your waterfall chains
// const STAT_KEYS = ['hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck'] as const;
// const CAP_KEYS = ['capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'] as const;
// const BASE_KEYS = ['totalFuel', 'totalAmmo', 'weight', 'rarity', 'slotCount', 'speed', 'range'] as const;

// export function flattenUnifiedJsonToModels(classesList: UnifiedShipJsonClass[]): FlatShipExtraction[] {
//     const extractions: FlatShipExtraction[] = [];

//     for (const classNode of classesList) {
//         // Step A: Resolve Tiers blueprint. Defaults to base Tier 1 if tiers array is empty/missing.
//         const activeTiers = classNode.tiers?.length 
//             ? classNode.tiers 
//             : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {} }];

//         // Step B: Resolve Variants baseline. Lone wolves (empty variants) auto-generate their base array here.
//         const activeVariants = classNode.variants?.length
//             ? classNode.variants
//             : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];

//         // Step C: Execute Uniform Matrix generation loop
//         for (const variant of activeVariants) {
//             // Extract variant-specific localized evolution tiers
//             const localCustomTierIndices = variant.customEvolutions?.map(e => e.tierIndex) || [];
//             // Extract class-wide global custom evolution tiers
//             const globalCustomTierIndices = classNode.globalCustomEvolutions?.map(e => e.tierIndex) || [];
            
//             // Unify all sets: regular blueprints, global overrides, and localized mutations to establish complete coordinates
//             const allTierIndices = Array.from(new Set([
//                 ...activeTiers.map(t => t.tierIndex),
//                 ...globalCustomTierIndices,
//                 ...localCustomTierIndices
//             ])).sort((a, b) => a - b);

//             for (const currentTierIndex of allTierIndices) {
//                 // Historical Filter Guard: Skip generation if this specific unit explicitly skipped this upgrade path
//                 // --- Cascades Upward ---
//                 // Find the lowest disabled tier for this variant
//                 const cutOffTier = variant.disabledTiers && variant.disabledTiers.length > 0
//                     ? Math.min(...variant.disabledTiers)
//                     : null;

//                 // Skip generation if the current tier is at or above the cutoff point
//                 if (cutOffTier !== null && currentTierIndex >= cutOffTier) continue;

//                 // Locate structural components to map values against the hierarchical waterfall chain
//                 const globalTier = activeTiers.find(t => t.tierIndex === currentTierIndex);
//                 const globalCustomMutation = classNode.globalCustomEvolutions?.find(e => e.tierIndex === currentTierIndex);
//                 const specificMutation = variant.customEvolutions?.find(e => e.tierIndex === currentTierIndex);

//                 // Priority Hierarchy Array: Leftmost elements override rightmost elements
//                 // Core stat assignment hierarchy (Mutation Overrides > Global Custom Overrides > Global Tier Overrides > Variant Quirks > Base Class Stats)
//                 const dynamicChain = [
//                     specificMutation?.statOverrides, 
//                     globalCustomMutation?.statOverrides, 
//                     globalTier?.statOverrides, 
//                     variant, 
//                     classNode
//                 ];

//                 const finalNation = variant.nationality ?? classNode.nationality;
//                 // Suffix waterfall: Variant Mutation > Global Mutation > Standard Tier > Base
//                 const finalSuffix = specificMutation?.toSuffix 
//                 ?? globalCustomMutation?.toSuffix 
//                 ?? globalTier?.suffix 
//                 ?? "";
                
//                 const computedName = finalSuffix && finalSuffix.trim() !== ""
//                     ? `${variant.name} ${finalSuffix.trim()}`
//                     : variant.name;

//                 // Parse contextual comments out of the matching node
//                 // Priority: Local Custom Mutation Comment > Global Custom Mutation Comment > Standard Tier Blueprint Comment
//                 const resolvedComment = specificMutation?.comment 
//                     ?? globalCustomMutation?.comment 
//                     ?? (globalTier as any)?.comment // Cast because interface might lack explicitly typed comments
//                     ?? null;

//                 // Handle timeline resolution
//                 let computedLaunchYear = currentTierIndex === 1 
//                     ? (variant.launchYear ?? classNode.launchYear) 
//                     : (globalTier?.launchYearFallback ?? classNode.launchYear);
                
//                 computedLaunchYear = specificMutation?.toLaunchYear 
//                     ?? globalCustomMutation?.toLaunchYear 
//                     ?? variant.tierLaunchYears?.[String(currentTierIndex)] 
//                     ?? computedLaunchYear;

//                 // Build mapping dictionaries dynamically using the waterfall compiler helper
//                 const resolvedStats: any = {};
//                 [...BASE_KEYS, ...STAT_KEYS, ...CAP_KEYS].forEach(key => {
//                     resolvedStats[key] = resolveStat(dynamicChain, key, (classNode as any)[key]);
//                 });

//                 resolvedStats.airplaneCount = resolveStat([specificMutation?.statOverrides, globalCustomMutation?.statOverrides, globalTier?.statOverrides, variant], 'airplaneCount', classNode.airplaneCount);

//                 const computedSlots = variant.defaultEquipmentSlots 
//                     ?? specificMutation?.defaultEquipmentSlots
//                     ?? globalCustomMutation?.defaultEquipmentSlots
//                     ?? globalTier?.defaultEquipmentSlots 
//                     ?? classNode.defaultEquipmentSlots 
//                     ?? [];
//                 const isBaseForm = classNode.isBaseForm !== undefined
//                     ? classNode.isBaseForm
//                     : (currentTierIndex === 1 && !specificMutation && !globalCustomMutation);

//                 extractions.push({
//                     modelRow: buildModelRow(computedName, variant.name, computedLaunchYear, finalNation,
//                         classNode.shipClass, classNode.shipType, resolvedStats, finalSuffix, currentTierIndex, resolvedComment, isBaseForm),
//                     equipmentSlots: computedSlots,
//                     allowedEquipmentTypes: specificMutation?.allowedEquipmentTypes
//                         ?? globalTier?.allowedEquipmentTypes
//                         ?? variant.allowedEquipmentTypes 
//                         ?? classNode.allowedEquipmentTypes 
//                         ?? []
//                 });            }
//         }
//     }
//     return extractions;
// }

// // Internal compiler helper to format a single row accurately for Drizzle
// function buildModelRow(
//     displayName: string, 
//     rawName: string, 
//     year: number, 
//     nation: any, 
//     shipClass: string, 
//     shipType: string, 
//     stats: any, 
//     suffix: string, 
//     tierIndex: number,
//     customComment: string | null, // Parameter accepted here
//     isBaseForm: boolean
// ): typeof shipTemplates.$inferInsert {
//     // Fallback template string if no specific JSON branch description comment exists
//     const fallbackDescription = `The historical ${shipClass}-class ${shipType}, ${displayName}.`;


//     const row: any = {
//         templateType: "friendly",
//         code: deriveDbCode(nation, rawName, year, suffix),
//         name: displayName, // Saved cleanly as "Fletcher Mk2" for the game UI
//         launchYear: year,
//         tier: tierIndex,
//         nationality: nation,
//         shipClass,
//         shipType,
//         description: customComment && customComment.trim() !== "" ? customComment : fallbackDescription,
//         airplaneCount: shipType === "aircraft_carrier" ? stats.airplaneCount ?? 60 : 0,
//         isBaseForm,
//     };

//     // Automatically apply collected stat blocks into the output Drizzle record row
//     [...BASE_KEYS, ...STAT_KEYS, ...CAP_KEYS].forEach(key => { row[key] = stats[key]; });
//     return row;
// }

// export async function seedShipFromJSON(fileContent: string) {
//     const masterJsonList = JSON.parse(fileContent) as UnifiedShipJsonClass[];
//     console.log(`⚓ Compiling unified ship ledger...`);

//     // 1. Flatten the JSON data into rows and extract slot settings out-of-band
//     const extractions = flattenUnifiedJsonToModels(masterJsonList);
    
//     // 2. Fetch all equipment templates from the DB to instantly map string codes
//     const gearRows = await db.select({ code: equipmentTemplates.code }).from(equipmentTemplates);
//     const validGearCodes = new Set<string>(gearRows.map(r => r.code));

//     // This array collects all slot settings to write to the database in a final bulk step
//     const pendingSlotInserts: Array<{ 
//         shipTemplateCode: string; 
//         slotIndex: number; 
//         defaultEquipmentTemplateCode: string | null 
//     }> = [];
    
//     // Tracks allowed equipment type validation records for bulk execution
//     const pendingRestrictionInserts: Array<{ 
//         shipTemplateCode: string;
//         shipType: string; 
//         allowedEquipmentType: any 
//     }> = [];

//     console.log(`🚀 Executing sync for ${extractions.length} generated database records...`);
//     const dynamicUpdateSet = syncColumnsOnConflict(shipTemplates, ["id", "code"]);
//     for (const item of extractions) {
//         // 3. Insert or update the ship template row. 
//         const [insertedShip] = await db
//             .insert(shipTemplates)
//             .values(item.modelRow)
//             .onConflictDoUpdate({
//                 target: shipTemplates.code,
//                 set: dynamicUpdateSet
//             })
//             .returning({ 
//                 code: shipTemplates.code, 
//                 slotCount: shipTemplates.slotCount, 
//                 shipType: shipTemplates.shipType,
//                 isBaseForm: shipTemplates.isBaseForm
//         });

//         interface ManualAssignment {
//             equipmentCode: string;
//         }

//         // 2. Explicitly type the helper function parameters
//         const getMappedGearCode = (
//             manualAssignment: ManualAssignment | null | undefined, 
//             validGearCodes: Set<string>, 
//             slotIndex: number
//         ): string | null => {
//             if (!manualAssignment) return null;
            
//             const { equipmentCode } = manualAssignment;
//             if (validGearCodes.has(equipmentCode)) {
//                 return equipmentCode;
//             }
            
//             console.warn(`⚠️ Equipment alignment mismatch: Hardware key '${equipmentCode}' not found in database registry. Leaving slot ${slotIndex} empty.`);
//             return null;
//         };
//         // 4. Generate the database rows for each slot up to the ship's absolute capacity bound
//         for (let i = 0; i < insertedShip.slotCount; i++) {
//             const manualAssignment = item.equipmentSlots.find(s => s.slotIndex === i);
//             const mappedGearCode = getMappedGearCode(manualAssignment, validGearCodes, i);

//             pendingSlotInserts.push({
//                 shipTemplateCode: insertedShip.code, 
//                 slotIndex: i,
//                 defaultEquipmentTemplateCode: mappedGearCode 
//             });
//         }

//         // Process dynamic equipment restriction configurations for this specific framework execution
//         for (const tag of item.allowedEquipmentTypes) {
//             pendingRestrictionInserts.push({ shipTemplateCode: insertedShip.code, shipType: insertedShip.shipType, allowedEquipmentType: tag });
//         }
//     }

//     // 5. Bulk write the relational slots configurations to the database
//     if (pendingSlotInserts.length > 0) {
//         console.log(`🔧 Bulk synchronization executing for ${pendingSlotInserts.length} loadout slots...`);
//         // ========================================================================
//         // PERFORMANCE & CONSTRAINT GUARD: PAYLOAD DEDUPLICATION
//         // ========================================================================
//         // PITFALL: If the same [shipTemplateCode, slotIndex] composite key appears
//         // multiple times in a single batch array passed to Drizzle's .values(), 
//         // Postgres throws a hard exception: 
//         // "ON CONFLICT DO UPDATE command cannot affect row a second time"
//         //
//         // SOLUTION: We process the raw array through a Map in a single linear pass.
//         // This achieves an optimal O(N) runtime performance footprint (compared to
//         // a nested O(N^2) upstream array scan) and cleanly guarantees uniqueness.
//         //
//         // BEHAVIORAL NOTE: map.set() naturally ensures the LAST discovered slot configuration
//         // wins. Because our extraction flow cascades down hierarchically:
//         //   [Base Class Defaults] -> [Variant Overrides] -> [Surgical Tier Upgrades]
//         // The most specific data tier will automatically overwrite generic defaults, 
//         // preserving systemic data integrity during data-merges.
//         // ========================================================================
        
        
//         // Deduplicate the batch array using a Map to prevent Postgres payload collision
//         const uniqueSlotsMap = new Map<string, typeof pendingSlotInserts[number]>();

//         for (const slot of pendingSlotInserts) {
//             const key = `${slot.shipTemplateCode}_${slot.slotIndex}`;
//             // Keeps the LAST discovered slot configuration if a duplicate exists
//             uniqueSlotsMap.set(key, slot);
//         }

//         const cleanSlotsToInsert = Array.from(uniqueSlotsMap.values());
        
//         console.log(`📊 Cleaned payload down to ${cleanSlotsToInsert.length} unique database slot rows.`);

//         await db.insert(shipTemplateEquipmentSlots)
//             .values(cleanSlotsToInsert)
//             .onConflictDoUpdate({
//                 target: [shipTemplateEquipmentSlots.shipTemplateCode, shipTemplateEquipmentSlots.slotIndex],
//                 set: { defaultEquipmentTemplateCode: sql`EXCLUDED.default_equipment_template_code` }
//             });
//     }

//     // Bulk write deployment restriction specifications to the layout framework
//     if (pendingRestrictionInserts.length > 0) {
//         console.log(`🔒 Mapping deployment restrictions for compiled variants...`);
        
//         const templateCodesToClean = [...new Set(pendingRestrictionInserts.map(r => r.shipTemplateCode))];
//         // OPTIMIZATION: Replaced network loop execution with a single bulk query deletion block
//         await db.delete(shipEquipmentRestrictions)
//             .where(inArray(shipEquipmentRestrictions.shipTemplateCode, templateCodesToClean));

//         await db.insert(shipEquipmentRestrictions).values(pendingRestrictionInserts);
//     }

//     // ==========================================
//     // TWO-TIER SYSTEM EVOLUTION ROUTER
//     // ==========================================
    
//     // System A Accumulator: Class-wide flat linear progress matrices
//     const pendingClassRules: Array<{
//         shipClass: string;
//         fromTier: number;
//         toTier: number;
//         requiredLevel: number;
//         toSuffix: string;
//         toLaunchYearFallback: number;
//         costs: JsonEvolutionCost[];
//     }> = [];

//     // System B Accumulator: Surgical variance exception graph steps
//     const pendingTemplateRules: Array<{
//         fromCode: string;
//         toCode: string;
//         requiredLevel: number;
//         costs: JsonEvolutionCost[];
//     }> = [];

//     // Parse the data structures out of the master configuration tree layout
//     for (const classNode of masterJsonList) {
//         const activeTiers = classNode.tiers && classNode.tiers.length > 0
//             ? classNode.tiers
//             : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {} }];

//         const activeVariants = classNode.variants && classNode.variants.length > 0
//             ? classNode.variants
//             : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];        const sortedTiers = [...activeTiers].sort((a, b) => a.tierIndex - b.tierIndex);

//         // 1. EXTRACT CLASS MATRIX SETTINGS (Runs ONCE per Class structural setup)
//         // Eliminates duplication across massive sister classes (e.g. Fletcher, Fubuki, etc.)
//         for (let i = 0; i < sortedTiers.length - 1; i++) {
//             const currentTier = sortedTiers[i];
//             const nextTier = sortedTiers[i + 1];
//             // UPDATED: Dynamically resolve costs using the waterfall helper
//             const thresholdCosts = resolveEvolutionCosts(
//                 nextTier.tierIndex,
//                 nextTier.evolutionCosts,
//                 undefined, // System A is variant-agnostic
//                 classNode.tiers,
//             );

//             if (thresholdCosts.length > 0) {
//                 pendingClassRules.push({
//                     shipClass: classNode.shipClass,
//                     fromTier: currentTier.tierIndex,
//                     toTier: nextTier.tierIndex,
//                     requiredLevel: currentTier.requiredShipLevel ?? 1,
//                     toSuffix: nextTier.suffix ?? "",
//                     // Fixed: Cascades directly back to base class data to prevent db constraint crash
//                     toLaunchYearFallback: nextTier.launchYearFallback ?? classNode.launchYear,
//                     costs: thresholdCosts
//                 });
//             }
//         }

//         // 2. EXTRACT SURGICAL EXCEPTION PATHWAYS (HMS Furious mutations, specific target caps)
//         for (const variant of activeVariants) {
//             // Combine variant-local custom evolutions and class-wide global custom branches
//             // This allows the router pass to parse cross-file redirects effortlessly
//             const activeCustomRules = [...(classNode.globalCustomEvolutions ?? []), ...(variant.customEvolutions ?? [])];

//             for (const override of activeCustomRules) {
//                 const sourceTierIndex = override.tierIndex - 1;

//                 // 1. Trace the source coordinate baseline history dynamically
//                 // Verify that the required source tier actually exists in our data pool.
//                 // If there is no global tier AND no custom tier matching the previous index,
//                 // we drop out early and do NOT generate an evolution route for this frame.
//                 // ========================================================================
//                 const prevCustom = activeCustomRules.find(r => r.tierIndex === sourceTierIndex);
//                 const prevGlobalTier = activeTiers.find(t => t.tierIndex === sourceTierIndex);
//                 if (!prevGlobalTier && !prevCustom) {
//                     // No valid previous tier found. Skip evolution rule generation entirely.
//                     continue;
//                 }
//                 // Since we verified the source exists, we can safely compute the code slugs
                
//                 // Replicate the exact timeline logic from your flattening loop
//                 let currentYear = sourceTierIndex === 1 
//                     ? (variant.launchYear ?? classNode.launchYear) 
//                     : (prevGlobalTier?.launchYearFallback ?? classNode.launchYear);
                
//                 currentYear = prevCustom?.toLaunchYear ?? currentYear;

//                 const currentSlugYear = variant.tierLaunchYears?.[String(sourceTierIndex)] ?? currentYear;

//                 // Replicate exact historical suffix waterfall for the 'from' node code
//                 const currentSuffix = prevCustom?.toSuffix 
//                     ?? prevGlobalTier?.suffix 
//                     ?? "";

//                 const currentCode = deriveDbCode(classNode.nationality, variant.name, currentSlugYear, currentSuffix);

//                 // 2. Compute specific destination mutation target criteria
//                 const targetVariant = override.toVariantName ?? variant.name;
//                 const targetSuffix = override.toSuffix 
//                     ?? activeTiers.find(t => t.tierIndex === override.tierIndex)?.suffix 
//                     ?? "";
                
//                 // Fallback to the previous tier's computed year if it's a completely loose tier
//                 let targetYear = override.toLaunchYear;
//                 if (!targetYear) {
//                     const targetTierObj = activeTiers.find(t => t.tierIndex === override.tierIndex);
//                     targetYear = targetTierObj ? targetTierObj.launchYearFallback : currentSlugYear;
//                 }
                
//                 const targetNation = (override as any).toNationality ?? classNode.nationality; 
//                 const targetCode = deriveDbCode(targetNation, targetVariant, targetYear, targetSuffix);
//                 // UPDATED: Resolving target evolution parameters dynamically
//                 const resolvedMutationCosts = resolveEvolutionCosts(
//                     override.tierIndex,             // The incoming target tier index
//                     override.evolutionCosts,         // Local surgical mutations
//                     variant.evolutionCosts,         // Variant-wide baseline config
//                     classNode.tiers,                // Global tier blueprint arrays
//                 );
                
//                 pendingTemplateRules.push({
//                     fromCode: currentCode, 
//                     toCode: targetCode,
//                     requiredLevel: override.requiredShipLevel ?? prevGlobalTier?.requiredShipLevel ?? 1,
//                     costs: resolvedMutationCosts // Verified array is populated cleanly here
//                 });
//             }
//         }
//     }

//     // --- WRITE ACTIONS SYSTEM A: CLASS-WIDE MATRIX PROFILE LOOKUPS ---
//     if (pendingClassRules.length > 0) {
//         console.log(`📉 Committing ${pendingClassRules.length} shared class matrix upgrade blueprints...`);
//         for (const rule of pendingClassRules) {
//             //console.log(rule)

//             const [insertedRule] = await db.insert(classEvolutionRules).values({
//                 shipClass: rule.shipClass, fromTier: rule.fromTier, toTier: rule.toTier,
//                 requiredShipLevel: rule.requiredLevel, toSuffix: rule.toSuffix, toLaunchYearFallback: rule.toLaunchYearFallback
//             }).onConflictDoUpdate({
//                 target: [classEvolutionRules.shipClass, classEvolutionRules.fromTier, classEvolutionRules.toTier],
//                 set: { requiredShipLevel: rule.requiredLevel, toSuffix: rule.toSuffix, toLaunchYearFallback: rule.toLaunchYearFallback }
//             }).returning({ id: classEvolutionRules.id });

//             // Clear historical cost mappings and insert the fresh normalized resource lines
//             await db.delete(classEvolutionCosts).where(eq(classEvolutionCosts.ruleId, insertedRule.id));
//             await db.insert(classEvolutionCosts).values(rule.costs.map((c: any) => ({ ruleId: insertedRule.id, resourceType: c.resourceType, amount: c.amount })));
//         }
//     }

//     // --- WRITE ACTIONS SYSTEM B: SURGICAL EXCEPTION EDGE MAPPINGS ---
//     if (pendingTemplateRules.length > 0) {
//         console.log(`🔗 Linking ${pendingTemplateRules.length} explicit mutation exception pathways...`);
//         const generatedShips = await db.select({ code: shipTemplates.code }).from(shipTemplates);
//         const existingShipCodes = new Set(generatedShips.map(s => s.code));

//         for (const rule of pendingTemplateRules) {
//             // Integrity Guard: verify both elements exist globally inside active templates
//             if (!existingShipCodes.has(rule.fromCode) || !existingShipCodes.has(rule.toCode)) {
//                 console.warn(`⚠️ Mutation pipeline skipped link: [${rule.fromCode}] -> [${rule.toCode}]. Cross-file tracking target missing.`);
//                 continue;
//             }

//             const [insertedRule] = await db.insert(templateEvolutionRules).values({
//                 fromTemplateCode: rule.fromCode, toTemplateCode: rule.toCode, requiredShipLevel: rule.requiredLevel
//             }).onConflictDoUpdate({
//                 target: [templateEvolutionRules.fromTemplateCode, templateEvolutionRules.toTemplateCode],
//                 set: { requiredShipLevel: rule.requiredLevel }
//             }).returning({ id: templateEvolutionRules.id });

//             // Flush old records and append specific overrides mapped to the target identifier
//             await db.delete(templateEvolutionCosts).where(eq(templateEvolutionCosts.ruleId, insertedRule.id));
//             if (rule.costs.length > 0) {
//                 await db.insert(templateEvolutionCosts).values(rule.costs.map((c: any) => ({ ruleId: insertedRule.id, resourceType: c.resourceType, amount: c.amount })));
//             }
//         }
//     }
//     console.log('✅ Entire fleet and loadout database ledger successfully synchronized!');
// }

