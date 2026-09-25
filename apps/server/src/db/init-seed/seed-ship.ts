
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
import {
    JsonEvolutionCost, type JsonSlotAssignment, UnifiedShipJsonClass, ClassTierDefinition,
    BASE_STAT_KEYS,
    CAP_STAT_KEYS,
    ShipType,
    MAX_SHIP_LEVEL
} from '@deephorizon/shared'

function determineHPCap(shipType: ShipType): number {
    switch (shipType) {
        case 'ironclad':
        case 'torpedo_boat':
        case 'coastal':
        case 'corvette':
        case 'auxiliary':
        case 'decoy_ship':
        case 'cargo_ship':
        case 'icebreaker':
        case 'fleet_oiler':
        case 'troop_transport':
        case 'repair_ship':
        case 'reefer':
            return 2;

        case 'destroyer':
        case 'destroyer_escort':
        case 'frigate':
        case 'submarine':
        case 'nuclear_submarine':
        case 'submarine_tender':
            return 3;
        case 'seaplane_tender':
            return 4;

        case 'protected_cruiser':
        case 'light_cruiser':
        case 'heavy_cruiser':
            return 5;

        case 'guided_missile_cruiser':
        case 'guided_missile_destroyer':
            return 5

        case 'light_aircraft_carrier':
            return 7;

        case 'battlecruiser':
        case 'aircraft_carrier':
            return 8;

        case 'battleship':
        case 'modern_aircraft_carrier':
            return 10;

        default: {
            // TypeScript exhaustive check to ensure all SHIP_TYPE values are handled
            const _exhaustiveCheck: never = shipType;
            return 1; // Default fallback
        }
    }
}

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
const LOGISTICS_KEYS = [
    'totalFuel', 'totalAmmo', 'weight', 'rarity', 'slotCount', 'speed', 'range'
];

const STAT_KEYS = [
    ...LOGISTICS_KEYS,
    ...BASE_STAT_KEYS,
    ...CAP_STAT_KEYS//.filter(key => key !== 'capHP')
];

export function flattenUnifiedJsonToModels(classesList: UnifiedShipJsonClass[]): FlatShipExtraction[] {
    const extractions: FlatShipExtraction[] = [];

    for (const classNode of classesList) {
        // Calculate class-wide fallback once based on shipType
        const defaultHPCap = determineHPCap(classNode.shipType);

        const activeTiers = classNode.tiers?.length ? classNode.tiers : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {}, requiredShipLevel: 1 }];
        const activeVariants = classNode.variants?.length ? classNode.variants : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];

        for (const variant of activeVariants) {
            const localCustomTierIndices = variant.customEvolutions?.map(e => e.tierIndex) || [];

            const allTierIndices = Array.from(new Set([
                ...activeTiers.map(t => t.tierIndex),
                // ...globalCustomTierIndices,
                ...localCustomTierIndices
            ])).sort((a, b) => a - b);



            const finalNation = variant.nationality ?? classNode.nationality;
            // --- NEW: Calculate the base Tier 1 code for this variant family ---
            const tier1Global = activeTiers.find(t => t.tierIndex === 1);
            const tier1Specific = variant.customEvolutions?.find(e => e.tierIndex === 1);

            const baseSuffix = tier1Specific?.toSuffix ?? tier1Global?.suffix ?? "";
            let baseLaunchYear = variant.launchYear ?? classNode.launchYear;
            baseLaunchYear = tier1Specific?.toLaunchYear ?? variant.tierLaunchYears?.[1] ?? baseLaunchYear;

            const originalShipCode = variant.originalShipCode ?? deriveDbCode(finalNation, variant.name, baseLaunchYear, baseSuffix);
            // -------------------------------------------------------------------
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

                const finalSuffix = specificMutation?.toSuffix ?? globalTier?.suffix ?? "";
                const computedName = finalSuffix.trim() ? `${variant.name} ${finalSuffix.trim()}` : variant.name;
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
                resolvedStats.maxBonusCapHP = classNode.maxBonusCapHP ?? defaultHPCap;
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
                        originalShipCode: originalShipCode,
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

    for (let level = 1; level <= MAX_SHIP_LEVEL; level++) {
        const required = level === MAX_SHIP_LEVEL ? 0n : BigInt(100 + (level * 20));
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
    // console.table(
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

        // //Flatten the array in case some files contain arrays and others are single objects
        // const rawClasses = allShipsData.flat();

        // //Extract only the relevant properties needed for ship template flattening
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



export { JsonSlotAssignment };

