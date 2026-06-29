
import { syncColumnsOnConflict } from "./seed-index";
import {
    shipTemplates,
    shipTemplateEquipmentSlots,
    shipLevelExpThresholds,
    equipmentTemplates,
    equipmentTagEnum,
    shipTypeEnum, 
    shipSpeedEnum, 
    shipRangeEnum,
    shipNationalityEnum,
    shipEquipmentRestrictions,
    
    classEvolutionRules,
    classEvolutionCosts,
    templateEvolutionRules,
    templateEvolutionCosts,
    
    resourceTypes
} from "../schema";
import { promises as fs } from 'fs';
import path from 'path';
import { db } from "../client"
import { eq, sql,InferInsertModel  } from "drizzle-orm"


export async function seedShipGrowth() {
    const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
    let cumulativeExp = 0n;
    
    for (let level = 1; level <= 150; level += 1) {
        const required = level === 150 ? 0n : BigInt(100 + (level * 20));
        expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
        cumulativeExp += required;
    }
    await db
        .insert(shipLevelExpThresholds)
        .values(expRows)
        .onConflictDoUpdate({
            // 1. Target must be the unique identifier/primary key
            target: [shipLevelExpThresholds.level], 
            // 2. Pass the dynamic object directly to 'set'
            set: syncColumnsOnConflict(shipLevelExpThresholds, ['level', 'createdAt']) 
        });
}

export interface JsonSlotAssignment {
    slotIndex: number;
    equipmentCode: string;
}

export interface JsonEvolutionCost {
    resourceType: typeof resourceTypes.enumValues[number];
    amount: number;
}

//Define a lean type representing only what you actually want to type into your JSON file
export interface UnifiedJsonClass {
    shipClass: string;
    shipType: typeof shipTypeEnum.enumValues[number];
    nationality: typeof shipNationalityEnum.enumValues[number];
    launchYear: number; // Used as fallback if variant doesn't specify one
    rarity: number;
    slotCount: number;
    speed: typeof shipSpeedEnum.enumValues[number];
    range: typeof shipRangeEnum.enumValues[number];
    totalFuel: number;
    totalAmmo: number;
    weight: number;
    
    // Core stats block directly on the layout
    hp: number; firepower: number; torpedo: number; aa: number; armor: number; evasion: number; asw: number; los: number; luck: number;
    capFirepower: number; capTorpedo: number; capAA: number; capArmor: number; capEvasion: number; capASW: number; capLOS: number; capLuck: number;
    airplaneCount: number;
    
    allowedEquipmentTypes: typeof equipmentTagEnum.enumValues[number][];
    defaultEquipmentSlots?: JsonSlotAssignment[];


    evolutionCosts?: JsonEvolutionCost[]; // Default base costs if tiers don't specify them
    // ==========================================
    // Global Modification Blueprints
    // ==========================================
    tiers?: {
        tierIndex: number;
        suffix: string;
        launchYearFallback: number;
        requiredShipLevel?: number;
        evolutionCosts?: JsonEvolutionCost[];
        statOverrides: {
            rarity?: number;
            slotCount?: number;
            speed?: typeof shipSpeedEnum.enumValues[number];
            range?: typeof shipRangeEnum.enumValues[number];
            totalFuel?: number;
            totalAmmo?: number;
            weight?: number;
            hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
            capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
            airplaneCount?: number;
        };
        defaultEquipmentSlots?: JsonSlotAssignment[];
    }[];

    globalCustomEvolutions?: {
        tierIndex: number;
        toClassName?: string;   
        toVariantName?: string; 
        toSuffix?: string;      
        toLaunchYear?: number;  
        requiredShipLevel?: number;
        evolutionCosts?: JsonEvolutionCost[];

        statOverrides?: {
            rarity?: number;
            slotCount?: number;
            speed?: typeof shipSpeedEnum.enumValues[number];
            range?: typeof shipRangeEnum.enumValues[number];
            totalFuel?: number;
            totalAmmo?: number;
            weight?: number;
            hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
            capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
            airplaneCount?: number;
        };
        defaultEquipmentSlots?: JsonSlotAssignment[];
    }[];

    // Optional collection of variations / sister vessels
    variants?: {
        name: string;
        launchYear: number;
        suffix?: string; // e.g. "Mk2" or "Kai"
        nationality?: typeof shipNationalityEnum.enumValues[number];
        slotCount?: number;
        rarity?: number;

        totalFuel?: number;
        totalAmmo?: number;
        weight?: number;
        // Optional flat stat overrides
        hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
        capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
        airplaneCount?: number;

        allowedEquipmentTypes?: typeof equipmentTagEnum.enumValues[number][]; 
        defaultEquipmentSlots?: JsonSlotAssignment[];
        evolutionCosts?: JsonEvolutionCost[];
        customEvolutions?: {
            tierIndex: number;
            /** * Allows redirection. For example, if HMS Furious Tier 1 (Battlecruiser) 
             * evolves into an entirely different class or archetype layout at Tier 2.
             */
            toClassName?: string;   // Cross-class target layout anchor
            toVariantName?: string; // Cross-sister naming anchor
            toSuffix?: string;      // Morph target suffix modifier
            toLaunchYear?: number;  // Precise target timeline year overwrite
            requiredShipLevel?: number;
            evolutionCosts?: JsonEvolutionCost[];

            statOverrides?: {
                rarity?: number;
                slotCount?: number;
                speed?: typeof shipSpeedEnum.enumValues[number];
                range?: typeof shipRangeEnum.enumValues[number];
                totalFuel?: number;
                totalAmmo?: number;
                weight?: number;
                hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
                capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
                airplaneCount?: number;
            };
            defaultEquipmentSlots?: JsonSlotAssignment[];
        }[];
        // Sister-Specific Filters
        disabledTiers?: number[];
        tierLaunchYears?: Record<string, number>; // Maps tierIndex string keys to specific years, e.g. { "2": 1945 }
    }[];
}

export interface FlatShipExtraction {
    modelRow: typeof shipTemplates.$inferInsert;
    equipmentSlots: JsonSlotAssignment[];
    allowedEquipmentTypes: typeof equipmentTagEnum.enumValues[number][];
}
// ==========================================
// 2. SYSTEM UTILITY COMPILERS
// ==========================================

/**
 * Standard slug engine used across extraction and graph processing routines 
 * to guarantee identical DB code strings without manual typing.
 */
export function deriveDbCode(nation: string, rawName: string, year: number, suffix?: string): string {
    const slugNation = nation.toLowerCase().replace(/[\s-]/g, "_");
    const slugName = rawName.toLowerCase().replace(/[\s-]/g, "_");
    const cleanSuffix = suffix && suffix.trim() !== "" 
        ? suffix.trim().toLowerCase().replace(/[\s-]/g, "_") 
        : "base";
    return `${slugNation}_${slugName}_${year}_${cleanSuffix}`;
}

export function flattenUnifiedJsonToModels(classesList: UnifiedJsonClass[]): FlatShipExtraction[] {
    const extractions: FlatShipExtraction[] = [];

    for (const classNode of classesList) {
        // Step A: Resolve Tiers blueprint. Defaults to base Tier 1 if tiers array is empty/missing.
        const activeTiers = classNode.tiers && classNode.tiers.length > 0 
            ? classNode.tiers 
            : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {} }];

        // Step B: Resolve Variants baseline. Lone wolves (empty variants) auto-generate their base array here.
        const activeVariants = classNode.variants && classNode.variants.length > 0
            ? classNode.variants
            : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];

        // Step C: Execute Uniform Matrix generation loop
        for (const variant of activeVariants) {
            
            // Extract any custom rules to dynamically append exception tiers to our loop matrix
            const localCustomTierIndices = variant.customEvolutions?.map(e => e.tierIndex) || [];
            
            const globalCustomTierIndices = classNode.globalCustomEvolutions?.map(e => e.tierIndex) || [];


            // Unify global and localized variant tier indices to establish complete traversal coordinates
            const allTierIndices = Array.from(new Set([
                ...activeTiers.map(t => t.tierIndex),
                ...globalCustomTierIndices,
                ...localCustomTierIndices
            ])).sort((a, b) => a - b);

            for (const currentTierIndex of allTierIndices) {
                
                // Historical Filter Guard: Skip generation if this specific unit explicitly skipped this upgrade path
                if (variant.disabledTiers?.includes(currentTierIndex)) {
                    continue; 
                }

                // Locate structural components to map values against the hierarchical waterfall chain
                const globalTier = activeTiers.find(t => t.tierIndex === currentTierIndex);
                const globalCustomMutation = classNode.globalCustomEvolutions?.find(e => e.tierIndex === currentTierIndex);
                const specificMutation = variant.customEvolutions?.find(e => e.tierIndex === currentTierIndex);

                const finalNation = variant.nationality ?? classNode.nationality;
                const finalSuffix = specificMutation?.toSuffix 
                ?? globalCustomMutation?.toSuffix 
                ?? globalTier?.suffix 
                ?? "";
                
                const computedName = finalSuffix && finalSuffix.trim() !== ""
                    ? `${variant.name} ${finalSuffix.trim()}`
                    : variant.name;

                // Handle timeline resolution
                let computedLaunchYear = currentTierIndex === 1 ? (variant.launchYear ?? classNode.launchYear) : (globalTier?.launchYearFallback ?? classNode.launchYear);
                if (globalCustomMutation?.toLaunchYear) {
                    computedLaunchYear = globalCustomMutation.toLaunchYear;
                }
                if (specificMutation?.toLaunchYear) {
                    computedLaunchYear = specificMutation.toLaunchYear;
                }
                if (variant.tierLaunchYears && variant.tierLaunchYears[String(currentTierIndex)]) {
                    computedLaunchYear = variant.tierLaunchYears[String(currentTierIndex)];
                }

                // Core stat assignment hierarchy (Mutation Overrides > Global Tier Overrides > Variant Quirks > Base Class Stats)
                const hybridData: Omit<UnifiedJsonClass, 'variants' | 'tiers'> = {
                    shipClass: classNode.shipClass,
                    shipType: classNode.shipType,
                    nationality: finalNation,
                    launchYear: computedLaunchYear,
                    speed: classNode.speed,
                    range: classNode.range,
                    
                    totalFuel: specificMutation?.statOverrides?.totalFuel ?? globalCustomMutation?.statOverrides?.totalFuel ?? globalTier?.statOverrides?.totalFuel ?? variant.totalFuel ?? classNode.totalFuel,
                    totalAmmo: specificMutation?.statOverrides?.totalAmmo ?? globalCustomMutation?.statOverrides?.totalAmmo ?? globalTier?.statOverrides?.totalAmmo ?? variant.totalAmmo ?? classNode.totalAmmo,
                    weight: specificMutation?.statOverrides?.weight ?? globalCustomMutation?.statOverrides?.weight ?? globalTier?.statOverrides?.weight ?? variant.weight ?? classNode.weight,
                    
                    rarity: specificMutation?.statOverrides?.rarity ?? globalCustomMutation?.statOverrides?.rarity ?? globalTier?.statOverrides?.rarity ?? variant.rarity ?? classNode.rarity,
                    slotCount: specificMutation?.statOverrides?.slotCount ?? globalCustomMutation?.statOverrides?.slotCount ?? globalTier?.statOverrides?.slotCount ?? variant.slotCount ?? classNode.slotCount,
                    
                    hp: specificMutation?.statOverrides?.hp ?? globalCustomMutation?.statOverrides?.hp ?? globalTier?.statOverrides?.hp ?? variant.hp ?? classNode.hp,
                    firepower: specificMutation?.statOverrides?.firepower ?? globalCustomMutation?.statOverrides?.firepower ?? globalTier?.statOverrides?.firepower ?? variant.firepower ?? classNode.firepower,
                    torpedo: specificMutation?.statOverrides?.torpedo ?? globalCustomMutation?.statOverrides?.torpedo ?? globalTier?.statOverrides?.torpedo ?? variant.torpedo ?? classNode.torpedo,
                    aa: specificMutation?.statOverrides?.aa ?? globalCustomMutation?.statOverrides?.aa ?? globalTier?.statOverrides?.aa ?? variant.aa ?? classNode.aa,
                    armor: specificMutation?.statOverrides?.armor ?? globalCustomMutation?.statOverrides?.armor ?? globalTier?.statOverrides?.armor ?? variant.armor ?? classNode.armor,
                    evasion: specificMutation?.statOverrides?.evasion ?? globalCustomMutation?.statOverrides?.evasion ?? globalTier?.statOverrides?.evasion ?? variant.evasion ?? classNode.evasion,
                    asw: specificMutation?.statOverrides?.asw ?? globalCustomMutation?.statOverrides?.asw ?? globalTier?.statOverrides?.asw ?? variant.asw ?? classNode.asw,
                    los: specificMutation?.statOverrides?.los ?? globalCustomMutation?.statOverrides?.los ?? globalTier?.statOverrides?.los ?? variant.los ?? classNode.los,
                    luck: specificMutation?.statOverrides?.luck ?? globalCustomMutation?.statOverrides?.luck ?? globalTier?.statOverrides?.luck ?? variant.luck ?? classNode.luck,
                    
                    capFirepower: specificMutation?.statOverrides?.capFirepower ?? globalCustomMutation?.statOverrides?.capFirepower ?? globalTier?.statOverrides?.capFirepower ?? variant.capFirepower ?? classNode.capFirepower,
                    capTorpedo: specificMutation?.statOverrides?.capTorpedo ?? globalCustomMutation?.statOverrides?.capTorpedo ?? globalTier?.statOverrides?.capTorpedo ?? variant.capTorpedo ?? classNode.capTorpedo,
                    capAA: specificMutation?.statOverrides?.capAA ?? globalCustomMutation?.statOverrides?.capAA ?? globalTier?.statOverrides?.capAA ?? variant.capAA ?? classNode.capAA,
                    capArmor: specificMutation?.statOverrides?.capArmor ?? globalCustomMutation?.statOverrides?.capArmor ?? globalTier?.statOverrides?.capArmor ?? variant.capArmor ?? classNode.capArmor,
                    capEvasion: specificMutation?.statOverrides?.capEvasion ?? globalCustomMutation?.statOverrides?.capEvasion ?? globalTier?.statOverrides?.capEvasion ?? variant.capEvasion ?? classNode.capEvasion,
                    capASW: specificMutation?.statOverrides?.capASW ?? globalCustomMutation?.statOverrides?.capASW ?? globalTier?.statOverrides?.capASW ?? variant.capASW ?? classNode.capASW,
                    capLOS: specificMutation?.statOverrides?.capLOS ?? globalCustomMutation?.statOverrides?.capLOS ?? globalTier?.statOverrides?.capLOS ?? variant.capLOS ?? classNode.capLOS,
                    capLuck: specificMutation?.statOverrides?.capLuck ?? globalCustomMutation?.statOverrides?.capLuck ?? globalTier?.statOverrides?.capLuck ?? variant.capLuck ?? classNode.capLuck,
                    airplaneCount: specificMutation?.statOverrides?.airplaneCount ?? globalCustomMutation?.statOverrides?.airplaneCount ?? globalTier?.statOverrides?.airplaneCount ?? variant.airplaneCount ?? classNode.airplaneCount,
                    allowedEquipmentTypes: variant.allowedEquipmentTypes ?? classNode.allowedEquipmentTypes ?? []
                };

                const computedSlots = variant.defaultEquipmentSlots 
                    ?? specificMutation?.defaultEquipmentSlots
                    ?? globalCustomMutation?.defaultEquipmentSlots
                    ?? globalTier?.defaultEquipmentSlots 
                    ?? classNode.defaultEquipmentSlots 
                    ?? [];

                extractions.push({
                    modelRow: buildModelRow(computedName, variant.name, computedLaunchYear, finalNation, hybridData, finalSuffix, currentTierIndex),
                    equipmentSlots: computedSlots,
                    allowedEquipmentTypes: hybridData.allowedEquipmentTypes
                });
            }
        }
    }

    return extractions;
}

// Internal compiler helper to format a single row accurately for Drizzle
function buildModelRow(
    displayName: string, 
    rawName: string, 
    year: number, 
    nation: typeof shipNationalityEnum.enumValues[number], 
    source: Omit<UnifiedJsonClass, 'variants'>,
    suffix?: string,
    tierIndex: number = 1
): typeof shipTemplates.$inferInsert {
    // // Clean strings: strip spaces, dashes, and special punctuation
    // const slugName = rawName.toLowerCase().replace(/[\s-]/g, "_");
    // const slugNation = nation.toLowerCase().replace(/[\s-]/g, "_");
    // const cleanSuffix = suffix && suffix.trim() !== "" 
    //     ? suffix.trim().toLowerCase().replace(/[\s-]/g, "_") 
    //     : "base";

    // // Example Output for Fletcher Mk2: us_fletcher_1944_mk2
    // const permanentDbCode = `${slugNation}_${slugName}_${year}_${cleanSuffix}`;
    return {
        templateType: "friendly",
        code: deriveDbCode(nation, rawName, year, suffix),
        name: displayName, // Saved cleanly as "Fletcher Mk2" for the game UI
        launchYear: year,
        tier: tierIndex,
        nationality: nation,
        shipClass: source.shipClass,
        shipType: source.shipType,
        rarity: source.rarity,
        slotCount: source.slotCount,
        speed: source.speed,
        range: source.range,
        totalFuel: source.totalFuel,
        totalAmmo: source.totalAmmo,
        weight: source.weight,
        description: `The historical ${source.shipClass}-class ${source.shipType}, ${displayName}.`,

        hp: source.hp,
        firepower: source.firepower,
        torpedo: source.torpedo,
        aa: source.aa,
        armor: source.armor,
        evasion: source.evasion,
        asw: source.asw,
        los: source.los,
        luck: source.luck,
        airplaneCount: source.shipType === "aircraft_carrier" ? source.airplaneCount ?? 60 : 0,

        capFirepower: source.capFirepower,
        capTorpedo: source.capTorpedo,
        capAA: source.capAA,
        capArmor: source.capArmor,
        capEvasion: source.capEvasion,
        capASW: source.capASW,
        capLOS: source.capLOS,
        capLuck: source.capLuck,
    };
}

export async function seedShipFromJSON(fileContent: string) {
    const masterJsonList = JSON.parse(fileContent) as UnifiedJsonClass[];

    console.log(`⚓ Compiling unified ship ledger...`);

    // 1. Flatten the JSON data into rows and extract slot settings out-of-band
    const extractions = flattenUnifiedJsonToModels(masterJsonList);

    // 2. Fetch all equipment templates from the DB to instantly map string codes
    const gearRows = await db.select({ code: equipmentTemplates.code }).from(equipmentTemplates);
    const validGearCodes = new Set<string>(gearRows.map(r => r.code));

    // This array collects all slot settings to write to the database in a final bulk step
    const pendingSlotInserts: Array<{ 
        shipTemplateCode: string; 
        slotIndex: number; 
        defaultEquipmentTemplateCode: string | null 
    }> = [];
    
    // Tracks allowed equipment type validation records for bulk execution
    const pendingRestrictionInserts: Array<{ 
        shipTemplateCode: string;
        shipType: string; 
        allowedEquipmentType: any 
    }> = [];

    console.log(`🚀 Executing sync for ${extractions.length} generated database records...`);
    
    const dynamicUpdateSet = syncColumnsOnConflict(shipTemplates, ["id", "code"]);
    for (const item of extractions) {
        // 3. Insert or update the ship template row. 
        const [insertedShip] = await db
            .insert(shipTemplates)
            .values(item.modelRow)
            .onConflictDoUpdate({
                target: shipTemplates.code,
                set: dynamicUpdateSet
            })
            .returning({ 
                code: shipTemplates.code, 
                slotCount: shipTemplates.slotCount, 
                shipType: shipTemplates.shipType 
        });

        // 4. Generate the database rows for each slot up to the ship's absolute capacity bound
        for (let i = 0; i < insertedShip.slotCount; i++) {
            const manualAssignment = item.equipmentSlots.find(s => s.slotIndex === i);
            let mappedGearCode: string | null = null;

            if (manualAssignment) {
                if (validGearCodes.has(manualAssignment.equipmentCode)) {
                    mappedGearCode = manualAssignment.equipmentCode;
                } else {
                    console.warn(`⚠️  Equipment alignment mismatch: Hardware key '${manualAssignment.equipmentCode}' not found in database registry. Leaving slot ${i} empty.`);
                }
            }

            pendingSlotInserts.push({
                shipTemplateCode: insertedShip.code, 
                slotIndex: i,
                defaultEquipmentTemplateCode: mappedGearCode 
            });
        }

        // Process dynamic equipment restriction configurations for this specific framework execution
        for (const tag of item.allowedEquipmentTypes) {
            pendingRestrictionInserts.push({
                shipTemplateCode: insertedShip.code, 
                shipType: insertedShip.shipType,
                allowedEquipmentType: tag
            });
        }
    }

    // 5. Bulk write the relational slots configurations to the database
    if (pendingSlotInserts.length > 0) {
        console.log(`🔧 Bulk synchronization executing for ${pendingSlotInserts.length} loadout slots...`);
        await db.insert(shipTemplateEquipmentSlots)
            .values(pendingSlotInserts)
            .onConflictDoUpdate({
                target: [shipTemplateEquipmentSlots.shipTemplateCode, shipTemplateEquipmentSlots.slotIndex],
                set: {
                    defaultEquipmentTemplateCode: sql`EXCLUDED.default_equipment_template_code`
                }
            });
    }

    // Bulk write deployment restriction specifications to the layout framework
    if (pendingRestrictionInserts.length > 0) {
        console.log(`🔒 Mapping deployment restrictions for compiled variants...`);
        
        const templateCodesToClean = [...new Set(pendingRestrictionInserts.map(r => r.shipTemplateCode))];
        for (const targetCode of templateCodesToClean) {
            await db.delete(shipEquipmentRestrictions)
                .where(eq(shipEquipmentRestrictions.shipTemplateCode, targetCode)); 
        }

        await db.insert(shipEquipmentRestrictions).values(pendingRestrictionInserts);
    }

    // ==========================================
    // TWO-TIER SYSTEM EVOLUTION ROUTER
    // ==========================================
    
    // System A Accumulator: Class-wide flat linear progress matrices
    const pendingClassRules: Array<{
        shipClass: string;
        fromTier: number;
        toTier: number;
        requiredLevel: number;
        toSuffix: string;
        toLaunchYearFallback: number;
        costs: JsonEvolutionCost[];
    }> = [];

    // System B Accumulator: Surgical variance exception graph steps
    const pendingTemplateRules: Array<{
        fromCode: string;
        toCode: string;
        requiredLevel: number;
        costs: JsonEvolutionCost[];
    }> = [];

    // Parse the data structures out of the master configuration tree layout
    for (const classNode of masterJsonList) {
        const activeTiers = classNode.tiers && classNode.tiers.length > 0 
            ? classNode.tiers 
            : [{ tierIndex: 1, suffix: "", launchYearFallback: classNode.launchYear, statOverrides: {} }];

        const activeVariants = classNode.variants && classNode.variants.length > 0
            ? classNode.variants
            : [{ name: classNode.shipClass, launchYear: classNode.launchYear }];

        const sortedTiers = [...activeTiers].sort((a, b) => a.tierIndex - b.tierIndex);

        // 1. EXTRACT CLASS MATRIX SETTINGS (Runs ONCE per Class structural setup)
        // Eliminates duplication across massive sister classes (e.g. Fletcher, Fubuki, etc.)
        for (let i = 0; i < sortedTiers.length - 1; i++) {
            const currentTier = sortedTiers[i];
            const nextTier = sortedTiers[i + 1];
            
            // Prioritize tier level costs, fall back to global class definition costs
            const thresholdCosts = nextTier.evolutionCosts ?? classNode.evolutionCosts ?? [];

            if (thresholdCosts.length > 0) {
                pendingClassRules.push({
                    shipClass: classNode.shipClass,
                    fromTier: currentTier.tierIndex,
                    toTier: nextTier.tierIndex,
                    requiredLevel: currentTier.requiredShipLevel ?? 1,
                    toSuffix: nextTier.suffix ?? "",
                    toLaunchYearFallback: nextTier.launchYearFallback,
                    costs: thresholdCosts
                });
            }
        }

        // 2. EXTRACT SURGICAL EXCEPTION PATHWAYS (HMS Furious mutations, specific target caps)
        for (const variant of activeVariants) {
            // Standard linear sisters without variance blocks pass through untouched
            if (!variant.customEvolutions) continue;

            const classGlobalBranches = classNode.globalCustomEvolutions ?? [];
            const variantLocalBranches = variant.customEvolutions ?? [];

            // Combine both arrays so your existing System B logic handles them in one pass
            const activeCustomRules = [...classGlobalBranches, ...variantLocalBranches];

            for (const override of activeCustomRules) {
                for (let idx = 0; idx < sortedTiers.length; idx++) {
                    const currentTier = sortedTiers[idx];
                    
                    // Identify the starting structural coordinates matching this execution mutation tier
                    if (currentTier.tierIndex !== override.tierIndex - 1) continue;

                    // Compute unique source template text index properties safely
                    const currentYear = currentTier.tierIndex === 1 ? (variant.launchYear ?? classNode.launchYear) : currentTier.launchYearFallback;
                    const currentSlugYear = variant.tierLaunchYears?.[String(currentTier.tierIndex)] ?? currentYear;
                    const currentCode = deriveDbCode(classNode.nationality, variant.name, currentSlugYear, currentTier.suffix);

                    // Compute specific destination mutation target criteria
                    const targetVariant = override.toVariantName ?? variant.name;
                    const targetSuffix = override.toSuffix ?? '';
                    
                    let targetYear = override.toLaunchYear;
                    if (!targetYear) {
                        const targetTierObj = sortedTiers.find(t => t.tierIndex === override.tierIndex);
                        targetYear = targetTierObj ? targetTierObj.launchYearFallback : currentSlugYear;
                    }

                    const targetCode = deriveDbCode(classNode.nationality, targetVariant, targetYear, targetSuffix);

                    pendingTemplateRules.push({
                        fromCode: currentCode,
                        toCode: targetCode,
                        requiredLevel: override.requiredShipLevel ?? currentTier.requiredShipLevel ?? 1,
                        costs: override.evolutionCosts ?? variant.evolutionCosts ?? []
                    });
                }
            }
        }
    }

    // --- WRITE ACTIONS SYSTEM A: CLASS-WIDE MATRIX PROFILE LOOKUPS ---
    if (pendingClassRules.length > 0) {
        console.log(`📉 Committing ${pendingClassRules.length} shared class matrix upgrade blueprints...`);
        for (const rule of pendingClassRules) {
            const [insertedRule] = await db.insert(classEvolutionRules)
                .values({
                    shipClass: rule.shipClass,
                    fromTier: rule.fromTier,
                    toTier: rule.toTier,
                    requiredShipLevel: rule.requiredLevel,
                    toSuffix: rule.toSuffix,
                    toLaunchYearFallback: rule.toLaunchYearFallback
                })
                .onConflictDoUpdate({
                    target: [classEvolutionRules.shipClass, classEvolutionRules.fromTier, classEvolutionRules.toTier],
                    set: {
                    requiredShipLevel: rule.requiredLevel,
                    toSuffix: rule.toSuffix,
                    toLaunchYearFallback: rule.toLaunchYearFallback
                }
                })
                .returning({ id: classEvolutionRules.id });

            // Clear historical cost mappings and insert the fresh normalized resource lines
            await db.delete(classEvolutionCosts).where(eq(classEvolutionCosts.ruleId, insertedRule.id));
            await db.insert(classEvolutionCosts).values(
                rule.costs.map(c => ({
                    ruleId: insertedRule.id,
                    resourceType: c.resourceType,
                    amount: c.amount
                }))
            );
        }
    }

    // --- WRITE ACTIONS SYSTEM B: SURGICAL EXCEPTION EDGE MAPPINGS ---
    if (pendingTemplateRules.length > 0) {
        console.log(`🔗 Linking ${pendingTemplateRules.length} explicit mutation exception pathways...`);

        const generatedShips = await db.select({ code: shipTemplates.code }).from(shipTemplates);
        const existingShipCodes = new Set(generatedShips.map(s => s.code));

        for (const rule of pendingTemplateRules) {
            // Integrity Guard: verify both elements exist globally inside active templates
            if (!existingShipCodes.has(rule.fromCode) || !existingShipCodes.has(rule.toCode)) {
                console.warn(`⚠️ Mutation pipeline skipped link: [${rule.fromCode}] -> [${rule.toCode}]. Cross-file tracking target missing.`);
                continue;
            }

            const [insertedRule] = await db.insert(templateEvolutionRules)
                .values({
                    fromTemplateCode: rule.fromCode,
                    toTemplateCode: rule.toCode,
                    requiredShipLevel: rule.requiredLevel
                })
                .onConflictDoUpdate({
                    target: [templateEvolutionRules.fromTemplateCode, templateEvolutionRules.toTemplateCode],
                    set: { requiredShipLevel: rule.requiredLevel }
                })
                .returning({ id: templateEvolutionRules.id });

            // Flush old records and append specific overrides mapped to the target identifier
            await db.delete(templateEvolutionCosts).where(eq(templateEvolutionCosts.ruleId, insertedRule.id));
            if (rule.costs.length > 0) {
                await db.insert(templateEvolutionCosts).values(
                    rule.costs.map(c => ({
                        ruleId: insertedRule.id,
                        resourceType: c.resourceType,
                        amount: c.amount
                    }))
                );
            }
        }
    }

    console.log('✅ Entire fleet and loadout database ledger successfully synchronized!');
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

        // 4. Combine the data into one single payload
        const unifiedShipsData = allShipsData.flat(); 

        console.log(`[Seed] Successfully merged ${jsonFiles.length} files. Total ships to seed: ${unifiedShipsData.length}`);
        
        // 5. Convert back to text payload string to maintain step execution bindings
        const stringifiedPayload = JSON.stringify(unifiedShipsData);
        await seedShipFromJSON(stringifiedPayload);
        console.log('[Seed] Ship database successfully seeded!');

    } catch (error) {
        console.error('[Seed] Failed to seed ship database:', error);
        throw error;
    }
}