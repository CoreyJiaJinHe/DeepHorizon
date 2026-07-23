
import { syncColumnsOnConflict } from "../init-seed/seed-index";
import {
    shipTemplates,
    shipTemplateEquipmentSlots,
    shipLevelExpThresholds,
    equipmentTemplates,
    equipmentTagEnum,
    shipTypeEnum,
    shipSpeedEnum,
    shipRangeEnum,
    nationalityEnum,
    shipEquipmentRestrictions,
    resourceTypes,
} from "../schema";
import { classEvolutionRules, templateEvolutionRules } from "./ships-v2";
import { db } from "../client";
import { sql, inArray } from "drizzle-orm";
// -------------------------------------------------------------------------
// 1. Interfaces & Types
// -------------------------------------------------------------------------
export type ResourceTypeEnum = (typeof resourceTypes.enumValues)[number];
export type JsonEvolutionCost = Partial<Record<ResourceTypeEnum, number>>;
export interface JsonEvolutionCostItem { resourceType: ResourceTypeEnum; amount: number; }
export type RawEvolutionCosts = JsonEvolutionCost | JsonEvolutionCostItem[];

export interface JsonSlotAssignment { slotIndex: number; equipmentCode: string; }
// 1. Mandatory Baseline Combat & Cap Stats (Required for DB Root Instantiation)
export interface BaseStatBlock {
  hp: number;
  firepower: number;
  torpedo: number;
  aa: number;
  armor: number;
  evasion: number;
  asw: number;
  los: number;
  luck: number;
  airplaneCount: number;
  capFirepower: number;
  capTorpedo: number;
  capAA: number;
  capArmor: number;
  capEvasion: number;
  capASW: number;
  capLOS: number;
  capLuck: number;
}

// 2. Partial Stat Overrides (Used ONLY for Tiers, Variants, and Evolutions)
export type StatBlock = Partial<BaseStatBlock>;

// 3. Shared Custom Evolution Structure
export interface CustomEvolutionDefinition {
  tierIndex: number;
  toClassName?: string;
  toVariantName?: string;
  toSuffix?: string;
  toLaunchYear?: number;
  toNationality?: (typeof nationalityEnum.enumValues)[number];
  requiredShipLevel?: number;
  evolutionCosts?: RawEvolutionCosts;
  statOverrides?: StatBlock;
  defaultEquipmentSlots?: JsonSlotAssignment[];
  allowedEquipmentTypes?: (typeof equipmentTagEnum.enumValues)[number][];
  comment?: string;
}

// 4. Base Class Tier Definition
export interface TierDefinition {
  tierIndex: number;
  suffix: string;
  launchYearFallback: number;
  requiredShipLevel?: number;
  evolutionCosts?: RawEvolutionCosts;
  statOverrides?: StatBlock;
  defaultEquipmentSlots?: JsonSlotAssignment[];
  allowedEquipmentTypes?: (typeof equipmentTagEnum.enumValues)[number][];
  comment?: string;
}

// 5. Ship Variant Definition
export interface VariantDefinition {
  name: string;
  launchYear: number;
  suffix?: string;
  nationality?: (typeof nationalityEnum.enumValues)[number];
  statOverrides?: StatBlock;
  allowedEquipmentTypes?: (typeof equipmentTagEnum.enumValues)[number][];
  defaultEquipmentSlots?: JsonSlotAssignment[];
  evolutionCosts?: RawEvolutionCosts;
  customEvolutions?: CustomEvolutionDefinition[];
  disabledTiers?: number[];
  tierLaunchYears?: Record<string, number>;
}

// 6. Complete Root Entity Contract
export interface UnifiedShipJsonClass extends BaseStatBlock {
  // DB Primary Identification & Enums
  shipClass: string;
  shipType: (typeof shipTypeEnum.enumValues)[number];
  nationality: (typeof nationalityEnum.enumValues)[number];
  launchYear: number;
  rarity: number;
  slotCount: number;

  // Logistics & Mobility
  speed: (typeof shipSpeedEnum.enumValues)[number];
  range: (typeof shipRangeEnum.enumValues)[number];
  totalFuel: number;
  totalAmmo: number;
  weight: number;

  // Base Equipment & Setup
  allowedEquipmentTypes: (typeof equipmentTagEnum.enumValues)[number][];
  defaultEquipmentSlots?: JsonSlotAssignment[];

  // Optional Metadata & Root Evolutions
  isBaseForm?: boolean;
  evolutionCosts?: RawEvolutionCosts;

  // Progression Networks
  tiers?: TierDefinition[];
  globalCustomEvolutions?: CustomEvolutionDefinition[];
  variants?: VariantDefinition[];
}


export interface FlatShipExtraction {
    modelRow: typeof shipTemplates.$inferInsert;
    equipmentSlots: JsonSlotAssignment[];
    allowedEquipmentTypes: (typeof equipmentTagEnum.enumValues)[number][];
}// -------------------------------------------------------------------------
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
        const activeTiers = classNode.tiers?.length ? classNode.tiers : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {} }];
        const activeVariants = classNode.variants?.length ? classNode.variants : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];

        for (const variant of activeVariants) {
            const localCustomTierIndices = variant.customEvolutions?.map(e => e.tierIndex) || [];
            const globalCustomTierIndices = classNode.globalCustomEvolutions?.map(e => e.tierIndex) || [];
            
            const allTierIndices = Array.from(new Set([
                ...activeTiers.map(t => t.tierIndex),
                ...globalCustomTierIndices,
                ...localCustomTierIndices
            ])).sort((a, b) => a - b);

            for (const currentTierIndex of allTierIndices) {
                const cutOffTier = variant.disabledTiers?.length ? Math.min(...variant.disabledTiers) : null;
                if (cutOffTier !== null && currentTierIndex >= cutOffTier) continue;

                const globalTier = activeTiers.find(t => t.tierIndex === currentTierIndex);
                const globalCustomMutation = classNode.globalCustomEvolutions?.find(e => e.tierIndex === currentTierIndex);
                const specificMutation = variant.customEvolutions?.find(e => e.tierIndex === currentTierIndex);

                const dynamicChain = [
                    specificMutation?.statOverrides, 
                    globalCustomMutation?.statOverrides, 
                    globalTier?.statOverrides, 
                    variant, 
                    classNode
                ];

                const finalNation = variant.nationality ?? classNode.nationality;
                const finalSuffix = specificMutation?.toSuffix ?? globalCustomMutation?.toSuffix ?? globalTier?.suffix ?? "";
                const computedName = finalSuffix.trim() ? `${variant.name} ${finalSuffix.trim()}` : variant.name;
                const resolvedComment = specificMutation?.comment ?? globalCustomMutation?.comment ?? (globalTier as any)?.comment ?? null;

                let computedLaunchYear = currentTierIndex === 1 
                    ? (variant.launchYear ?? classNode.launchYear) 
                    : (globalTier?.launchYearFallback ?? classNode.launchYear);
                
                computedLaunchYear = specificMutation?.toLaunchYear ?? globalCustomMutation?.toLaunchYear ?? variant.tierLaunchYears?.[String(currentTierIndex)] ?? computedLaunchYear;

                const resolvedStats: any = {};
                for (const key of STAT_KEYS) {
                    resolvedStats[key] = resolveStatWaterfall(dynamicChain, key, (classNode as any)[key]);
                }
                resolvedStats.airplaneCount = resolveStatWaterfall(
                    [specificMutation?.statOverrides, globalCustomMutation?.statOverrides, globalTier?.statOverrides, variant],
                    'airplaneCount',
                    classNode.airplaneCount ?? 0
                );

                const computedSlots = variant.defaultEquipmentSlots 
                    ?? specificMutation?.defaultEquipmentSlots 
                    ?? globalCustomMutation?.defaultEquipmentSlots 
                    ?? globalTier?.defaultEquipmentSlots 
                    ?? classNode.defaultEquipmentSlots 
                    ?? [];

                const isBaseForm = classNode.isBaseForm !== undefined 
                    ? classNode.isBaseForm 
                    : (currentTierIndex === 1 && !specificMutation && !globalCustomMutation);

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
    const pendingRestrictions: Array<{ shipTemplateCode: string; shipType: string; allowedEquipmentType: any }> = [];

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
        const activeTiers = classNode.tiers?.length ? classNode.tiers : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {} }];
        const activeVariants = classNode.variants?.length ? classNode.variants : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];
        const sortedTiers = [...activeTiers].sort((a, b) => a.tierIndex - b.tierIndex);

        for (let i = 0; i < sortedTiers.length - 1; i++) {
            const currentTier = sortedTiers[i];
            const nextTier = sortedTiers[i + 1];
            const costs = resolveEvolutionCosts(nextTier.tierIndex, nextTier.evolutionCosts, undefined, classNode.tiers);
                //classNode.evolutionCosts);

            if (Object.keys(costs).length > 0) {
                const key = `${classNode.shipClass}_${currentTier.tierIndex}_${nextTier.tierIndex}`;
                pendingClassRulesMap.set(key, {
                    shipClass: classNode.shipClass,
                    fromTier: currentTier.tierIndex,
                    toTier: nextTier.tierIndex,
                    requiredShipLevel: currentTier.requiredShipLevel ?? 1,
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

                const currentSlugYear = variant.tierLaunchYears?.[String(sourceTierIndex)] ?? currentYear;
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
