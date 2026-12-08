
import {
    shipTypeEnum,
    nationalityEnum,
    shipSpeedEnum,
    shipRangeEnum,
    equipmentTagEnum,
    equipmentBehaviorKeyEnum,
    equipmentTemplates,
    allResourceTypes as ResourceTypes,
    ResourceTypeEnum,
    shipTemplates,

    shipTemplateEquipmentSlots,
    playerProfiles,
    rosterEntries,
    playerDiscoveredEquipment,
    playerEquipment,
    rosterEquipmentAssignments
} from '../db/schema';
import { db } from '../db/client';

import fs from 'fs/promises';
import path from 'path';
import { BaseStatKey, JsonEnemyVariant, JsonSlotAssignment, MapBridge, MapNode, Nationality, sanitizeRecommendedFleetStats, SchemaConfig, SHIP_TYPE, ShipRange, ShipSpeed, ShipType, STAT_CAP_KEYS, UnifiedJsonEnemyClass, EquipmentFamilyData as UnifiedJsonEquipmentGroup, UnifiedShipJsonClass, WORLD_STAGE_TYPES, WorldNodeType, WorldStageData, WorldStageType, WorldTemplateData } from '@deephorizon/shared'
import { BASE_STAT_KEYS, CAP_STAT_KEYS } from '@deephorizon/shared'
import { max, and, eq, lt, sql } from 'drizzle-orm';
import { syncColumnsOnConflict } from '../db/init-seed/utils';
import { fileURLToPath } from 'url';
import { calculateHighestPlayerShipID } from '../utils/calculateHighestPlayerShipId';

// -----------------------------------------------------------------------------
// Data Dictionaries for DRY Extraction
// -----------------------------------------------------------------------------
// We omit stats here since they are handled by the imported BASE_STAT_KEYS
const METRICS = ["baseExpWorth", "totalFuel", "totalAmmo", "weight", "aircraftCount", "rarity", "slotCount"] as const;
const ENUMS = ["speed", "range", "nationality"] as const;

// -----------------------------------------------------------------------------
// Utility Helpers

// -----------------------------------------------------------------------------
/** Guard to verify a value exists and is not an empty string */
const hasValue = (val: any): boolean =>
    val !== undefined && val !== null && String(val).trim() !== "";

/** 
 * Validates that structural identifiers exist. 
 * Missing stats are ignored (defaulting to 0 in DB schemas).
 */
const validateRequired = (source: any, fields: readonly string[]): string | null => {
    const missing = fields.find(f => source[f] === undefined || source[f] === null || source[f] === "");
    return missing ? `Validation Failed: Missing required identifier '${missing}'.` : null;
};

/** 
 * Plucks keys from a source object and runs them through a parser (Number/String).
 * If the key is missing or empty, it is simply omitted.
 */
const extract = <T>(source: any, keys: readonly string[], parser: (val: any) => T) => {
    if (!source || typeof source !== 'object') return {};
    return keys.reduce((acc, key) => {
        if (source[key] !== undefined && source[key] !== null && source[key] !== "") {
            acc[key] = parser(source[key]);
        }
        return acc;
    }, {} as Record<string, T>);
};

const mapCosts = (costs: any) => {
    if (!costs) return undefined;

    if (Array.isArray(costs)) {
        if (costs.length === 0) return undefined;
        const res = costs
            .filter((cost: any) => cost && hasValue(cost.resourceType) && hasValue(cost.amount))
            .map((cost: any) => ({
                resourceType: cost.resourceType as ResourceTypeEnum,
                amount: Number(cost.amount),
            }));
        return res.length > 0 ? res : undefined;
    }

    if (typeof costs === "object") {
        const entries = Object.entries(costs);
        if (entries.length === 0) return undefined;

        const res: Array<{ resourceType: ResourceTypeEnum; amount: number }> = [];

        for (const [key, val] of entries) {
            if (val && typeof val === "object" && "resourceType" in val && "amount" in val) {
                res.push({
                    resourceType: (val as any).resourceType as ResourceTypeEnum,
                    amount: Number((val as any).amount),
                });
            } else if (val !== undefined && val !== null && !isNaN(Number(val))) {
                res.push({
                    resourceType: key as ResourceTypeEnum,
                    amount: Number(val),
                });
            }
        }

        return res.length > 0 ? res : undefined;
    }

    return undefined;
};

const mapSlots = (slots: any, maxSlots: number): JsonSlotAssignment[] => {
    if (!slots) return [];

    const list = Array.isArray(slots)
        ? slots
        : typeof slots === "object"
            ? Object.values(slots)
            : [];

    if (list.length === 0) return [];

    return list
        .filter((slot: any) => slot && Number(slot.slotIndex) < maxSlots)
        .map((slot: any) => ({
            slotIndex: Number(slot.slotIndex),
            equipmentCode: String(slot.equipmentCode || ''),
        }));
};

export async function getMetaData(): Promise<SchemaConfig> {
    const shipTypes = (shipTypeEnum as any).enumValues || [];
    const nationalities = (nationalityEnum as any).enumValues || [];
    const speeds = (shipSpeedEnum as any).enumValues || [];
    const ranges = (shipRangeEnum as any).enumValues || [];
    const equipmentTypes = (equipmentTagEnum as any).enumValues || [];
    const equipBehaviorKeyTypes = (equipmentBehaviorKeyEnum as any).enumValues || [];
    const rawTemplates = await db.select({
        code: equipmentTemplates.code,
        type: equipmentTemplates.type,
        name: equipmentTemplates.name
    }).from(equipmentTemplates);
    const resourceValues = (ResourceTypes as any).enumValues || [];
    // Extract the direct weapon codes array safely
    const availableTemplates = rawTemplates.map(item => ({
        code: item.code,
        type: item.type,
        name: item.name
    }));



    const worldTemplates = await db.query.worldTemplates.findMany({
        with: {
            stages: {
                orderBy: (stages, { asc }) => [asc(stages.id)],
            },
        },
        orderBy: (templates, { asc }) => [asc(templates.id)],
    });

    return {
        shipTypes,
        nationalities,
        speeds,
        ranges,
        equipmentTypes,
        equipBehaviorKeyTypes,
        equipmentTemplates: availableTemplates,
        resourceTypes: resourceValues,
        worldTemplates: worldTemplates,
        expeditionTemplates: []
    };
}

export async function grabShipJsonSeed(rawInput: any): Promise<{
    success: boolean;
    ships?: any;
    error?: string;
    missingOrMalformedFiles?: string[];
}> {
    console.log(`[Retrieval Trace] Raw Input received:`, rawInput);
    // 1. Runtime Validation: Extract the string and check it against the enum values
    // If they passed an object like { type: 'cargo' }, extract it, otherwise assume it's a raw string
    // 1. Runtime Validation & Category Resolution
    const incomingString = typeof rawInput === 'object' && rawInput !== null ? rawInput.type : rawInput;
    const validShipTypes = shipTypeEnum.enumValues;
    const isAny = incomingString === 'any';

    if (!isAny && !validShipTypes.includes(incomingString as any)) {
        return {
            success: false,
            error: `[Validation Failure] Invalid ship type: "${incomingString}". Allowed types: ${validShipTypes.join(', ')}, any`
        };
    }

    // 2. Environment Path Verification. Resolve paths safely
    const envPath = process.env.SHIP_DATA_PATH;
    if (!envPath) {
        console.error('[Configuration Failure] SHIP_DATA_PATH environment variable is missing.');
        return {
            success: false,
            error: `[System Error] Severe backend misconfiguration: Data directory path is not set.`
        };
    }

    const folderPath = path.resolve(envPath);
    const typesToLoad: string[] = isAny ? validShipTypes : [incomingString];

    const aggregatedShips: any[] = [];
    const missingOrMalformedFiles: string[] = [];

    // 3. File I/O & Content Verification Loop
    for (const typeStr of typesToLoad) {
        const formattedShipType = typeStr.replaceAll('_', '-');
        const specifiedFile = `ships-${formattedShipType}.json`;
        const filePath = path.join(folderPath, specifiedFile);

        console.log(`[Retrieval] Attempting to retrieve ship data from: ${filePath}`);

        let fileContent: string;
        try {
            fileContent = await fs.readFile(filePath, 'utf8');
        } catch (ioError: any) {
            console.warn(`[File System Warning] Skipping missing or unreadable file "${specifiedFile}": ${ioError.message}`);
            missingOrMalformedFiles.push(specifiedFile);
            continue;
        }

        try {
            const parsedObj = JSON.parse(fileContent);
            if (Array.isArray(parsedObj)) {
                aggregatedShips.push(...parsedObj);
            } else {
                aggregatedShips.push(parsedObj);
            }
        } catch (parseError: any) {
            console.warn(`[Malformed JSON Warning] Skipping file with corrupt JSON structure "${specifiedFile}": ${parseError.message}`);
            missingOrMalformedFiles.push(specifiedFile);
            continue;
        }
    }

    return {
        success: true,
        ships: aggregatedShips,
        missingOrMalformedFiles: missingOrMalformedFiles.length > 0 ? missingOrMalformedFiles : undefined
    };
}

//TODO: Test this new function out. 
export async function appendShipJsonSeed(
    formData: any
): Promise<{ success: boolean; filePath?: string; error?: string }> {
    const REQUIRED_CORE_FIELDS = ["shipClass", "shipType", "nationality", "launchYear", "rarity", "slotCount"] as const;
    //const METRICS = ["launchYear", "rarity", "slotCount", "totalFuel", "totalAmmo", "weight", "aircraftCount", "maxBonusCapHP"] as const;
    console.log("Core Validation Checks")

    const envPath = process.env.SHIP_DATA_PATH;
    if (!envPath) {
        throw new Error("Missing target execution environment key: SHIP_DATA_PATH");
    }

    // -------------------------------------------------------------------------
    // 1. Core Structural Validation
    // -------------------------------------------------------------------------
    const coreValidationErr = validateRequired(formData, REQUIRED_CORE_FIELDS);
    if (coreValidationErr) return { success: false, error: coreValidationErr };

    if (formData.hp === undefined || formData.hp === null || Number(formData.hp) <= 0) {
        return { success: false, error: `Validation Failed: 'hp' must be provided and must be greater than 0.` };
    }

    // Comprehensive Stat Cap Validation
    for (const baseKey of BASE_STAT_KEYS) {
        if (baseKey === 'hp') continue;
        const capKey = STAT_CAP_KEYS[baseKey as BaseStatKey];
        const baseValue = formData[baseKey];
        const capValue = formData[capKey];

        if (!hasValue(baseValue) || !hasValue(capValue)) {
            return { success: false, error: `Validation Failed: Missing base stat or cap value for '${baseKey}'.` };
        }

        if (Number(baseValue) > Number(capValue)) {
            return {
                success: false,
                error: `Validation Failed: Base stat '${baseKey}' (${baseValue}) exceeds its ceiling cap '${capKey}' (${capValue}).`,
            };
        }
    }

    // -------------------------------------------------------------------------
    // 2. Progression Tier & Evolution Validation
    // -------------------------------------------------------------------------
    const rawTiers = formData.tiers || [];
    for (const tier of rawTiers) {
        if (Number(tier.tierIndex) > 1 && (!tier.requiredShipLevel || Number(tier.requiredShipLevel) <= 0)) {
            return {
                success: false,
                error: `Validation Failed: Tier index ${tier.tierIndex} requires a valid 'requiredShipLevel' greater than 0.`,
            };
        }
    }

    // -------------------------------------------------------------------------
    // 3. Payload Normalization
    // -------------------------------------------------------------------------
    const tiersExist = rawTiers.some((t: any) => Number(t.tierIndex) === 1);

    const unifiedClassPayload: UnifiedShipJsonClass = {
        shipClass: String(formData.shipClass),
        shipType: formData.shipType,
        nationality: formData.nationality,
        launchYear: Number(formData.launchYear),
        rarity: Number(formData.rarity),
        slotCount: Number(formData.slotCount),
        speed: formData.speed,
        range: formData.range || formData.fireRange,
        totalFuel: Number(formData.totalFuel || 0),
        totalAmmo: Number(formData.totalAmmo || 0),
        weight: Number(formData.weight || 0),
        aircraftCount: Number(formData.aircraftCount || 0),
        isBaseForm: hasValue(formData.isBaseForm) ? Boolean(formData.isBaseForm) : undefined,

        // Base Stats
        hp: Number(formData.hp),
        ...extract(formData, [...METRICS, ...BASE_STAT_KEYS, ...CAP_STAT_KEYS], Number) as any,

        allowedEquipmentTypes: formData.allowedEquipmentTypes || [],
        defaultEquipmentSlots: mapSlots(formData.defaultEquipmentSlots, Number(formData.slotCount)) || [],

        // System A: Global Custom Evolutions (Total Conversions / Class Overrides)
        globalCustomEvolutions: (formData.globalCustomEvolutions || []).length > 0
            ? (formData.globalCustomEvolutions || []).map((evo: any) => ({
                tierIndex: Number(evo.tierIndex),
                toClassName: evo.toClassName || undefined,
                toVariantName: evo.toVariantName || undefined,
                toNationality: evo.toNationality || undefined,
                toSuffix: evo.toSuffix || undefined,
                toLaunchYear: hasValue(evo.toLaunchYear) ? Number(evo.toLaunchYear) : undefined,
                requiredShipLevel: hasValue(evo.requiredShipLevel) ? Number(evo.requiredShipLevel) : undefined,
                evolutionCosts: mapCosts(evo.evolutionCosts),
                statOverrides: evo.statOverrides && Object.keys(evo.statOverrides).length > 0 ? evo.statOverrides : {},
                defaultEquipmentSlots: mapSlots(evo.defaultEquipmentSlots, Number(formData.slotCount)),
                comment: evo.comment || undefined,
            }))
            : undefined,

        // System A: Progression Tiers
        tiers: [
            ...(!tiersExist
                ? [
                    {
                        tierIndex: 1,
                        suffix: "",
                        launchYearFallback: Number(formData.launchYear),
                        statOverrides: {},
                    },
                ]
                : []),
            ...rawTiers.map((t: any) => ({
                tierIndex: Number(t.tierIndex),
                suffix: t.suffix || "",
                launchYearFallback: Number(t.launchYearFallback || formData.launchYear),
                requiredShipLevel: t.requiredShipLevel ? Number(t.requiredShipLevel) : undefined,
                evolutionCosts: mapCosts(t.evolutionCosts),
                allowedEquipmentTypes: t.allowedEquipmentTypes?.length > 0 ? t.allowedEquipmentTypes : undefined,
                statOverrides: t.statOverrides || {},
                comment: t.comment || undefined,
            })),
        ],

        // System B: Variants (Sister Ships & Localized Exception Pathways)
        variants: (formData.variants || []).map((v: any) => {
            const {
                name,
                launchYear,
                originalShipCode,
                suffix,
                nationality,
                allowedEquipmentTypes,
                disabledTiers,
                defaultEquipmentSlots,
                customEvolutions,
                tierLaunchYears,
                evolutionCosts,
                statOverrides,
                ...flatStatQuirks // Collects direct stat quirks like luck, capLuck, etc.
            } = v;

            return {
                name: String(name),
                launchYear: Number(launchYear),
                originalShipCode: hasValue(originalShipCode) ? String(originalShipCode) : undefined,
                suffix: suffix || undefined,
                nationality: nationality || undefined,
                tierLaunchYears: tierLaunchYears && Object.keys(tierLaunchYears).length > 0 ? tierLaunchYears : undefined,
                allowedEquipmentTypes: allowedEquipmentTypes?.length > 0 ? allowedEquipmentTypes : undefined,
                disabledTiers: disabledTiers?.length > 0 ? disabledTiers.map((tier: any) => Number(tier)) : undefined,
                defaultEquipmentSlots: mapSlots(defaultEquipmentSlots, Number(formData.slotCount)),
                evolutionCosts: mapCosts(evolutionCosts),

                // Preserve flat stat overrides if user assigned properties directly on variant
                ...flatStatQuirks,

                customEvolutions: customEvolutions?.length > 0
                    ? customEvolutions.map((evo: any) => ({
                        tierIndex: Number(evo.tierIndex),
                        toClassName: evo.toClassName || undefined,
                        toVariantName: evo.toVariantName || undefined,
                        toNationality: evo.toNationality || undefined,
                        toSuffix: evo.toSuffix || undefined,
                        toLaunchYear: evo.toLaunchYear ? Number(evo.toLaunchYear) : undefined,
                        requiredShipLevel: hasValue(evo.requiredShipLevel) ? Number(evo.requiredShipLevel) : 1,
                        evolutionCosts: mapCosts(evo.evolutionCosts),
                        statOverrides: evo.statOverrides && Object.keys(evo.statOverrides).length > 0 ? evo.statOverrides : undefined,
                        defaultEquipmentSlots: mapSlots(evo.defaultEquipmentSlots, Number(formData.slotCount)),
                        allowedEquipmentTypes: evo.allowedEquipmentTypes?.length > 0 ? evo.allowedEquipmentTypes : undefined,
                        comment: evo.comment || undefined,
                    }))
                    : undefined,
            };
        }),
    };

    // -------------------------------------------------------------------------
    // 4. File System Persistence
    // -------------------------------------------------------------------------
    const targetFolder = path.resolve(envPath);
    const safeFileName = `${formData.shipType.toLowerCase().replace(/[\s-]/g, "_")}_generation.json`;
    const targetFilePath = path.join(targetFolder, safeFileName);
    console.log(targetFilePath)
    let outputCollection: UnifiedShipJsonClass[] = [];

    try {
        const fileContent = await fs.readFile(targetFilePath, "utf8");
        outputCollection = JSON.parse(fileContent);
    } catch {
        outputCollection = [];
    }

    const existingIndex = outputCollection.findIndex((item) => item.shipClass === unifiedClassPayload.shipClass);
    if (existingIndex !== -1) {
        outputCollection[existingIndex] = unifiedClassPayload;
    } else {
        outputCollection.push(unifiedClassPayload);
    }

    await fs.writeFile(targetFilePath, JSON.stringify(outputCollection, null, 4), "utf8");

    return {
        success: true,
        filePath: targetFilePath,
    };
}

export async function grabEquipmentJsonSeed(rawInput: any): Promise<{ success: boolean; equipment?: any; error?: string }> {
    console.log(`[Retrieval Trace] Raw Input received for equipment seed:`, rawInput);

    // 1. Runtime Validation & Future Filtering Roadmap
    // Currently, we read the entire unified file. The block below outlines how this 
    // transforms once we shard into category files (e.g., equipment-cannons.json)
    /*
    const incomingString = typeof rawInput === 'object' && rawInput !== null ? rawInput.type : rawInput;
    const validEquipmentTypes = equipmentTagEnum.enumValues;
    
    if (!validEquipmentTypes.includes(incomingString as any)) {
        return {
            success: false,
            error: `[Validation Failure] Invalid equipment category: "${incomingString}". Allowed categories: ${validEquipmentTypes.join(', ')}`
        };
    }
    const equipmentType = incomingString as typeof equipmentTagEnum;
    */

    // 2. Environment Path Verification
    const envPath = process.env.EQUIPMENT_DATA_PATH;
    if (!envPath) {
        console.error('[Configuration Failure] EQUIPMENT_DATA_PATH environment variable is missing.');
        return {
            success: false,
            error: `[System Error] Severe backend misconfiguration: Equipment data directory path is not set.`
        };
    }

    const folderPath = path.resolve(envPath);

    // CURRENT ARCHITECTURE: Single unified file
    const specifiedFile = `equipment-unified.json`;

    // /* 
    // // FUTURE SHARDED ARCHITECTURE: Swap the hardcoded file above for the dynamic variant below:
    // const specifiedFile = `equipment-${equipmentType}s.json`; 
    // */

    const filePath = path.join(folderPath, specifiedFile);
    // const filePath = folderPath

    console.log(`[Retrieval] Attempting to retrieve unified equipment data from: ${filePath}`);

    // 3. File I/O Phase with granular tracing
    let fileContent: string;
    try {
        fileContent = await fs.readFile(filePath, 'utf8');
    } catch (ioError: any) {
        console.error(`[File System Error] IO operation crashed on path: ${filePath}`, ioError);
        if (ioError.code === 'ENOENT') {
            return {
                success: false,
                error: `[File Not Found] Expected configuration file missing at destination path: "${specifiedFile}".`
            };
        }
        return {
            success: false,
            error: `[Read Failure] OS block error accessing entity asset definitions: ${ioError.message}`
        };
    }

    // 4. Content Verification Isolation Block
    try {
        const parsedObj = JSON.parse(fileContent);

        return {
            success: true,
            equipment: parsedObj // Parsed tree shipped cleanly to the frontend
        };
    } catch (parseError: any) {
        console.error(`[Malformed JSON Corruption] Target file "${specifiedFile}" contains invalid formatting structure near offset positions:`, parseError);
        return {
            success: false,
            error: `[Data Corruption] File loaded successfully, but failed formatting validation tests: ${parseError.message}`
        };
    }
}


export async function appendEquipmentJsonSeed(
    formData: any
): Promise<{ success: boolean; filePath?: string; error?: string }> {
    const envPath = process.env.EQUIPMENT_DATA_PATH;
    if (!envPath) {
        throw new Error('Missing target execution environment key: EQUIPMENT_DATA_PATH');
    }

    // 1. Core Group Structural Validation
    const requiredFields = ['groupCode', 'type', 'nationality', 'serviceYear'];
    for (const field of requiredFields) {
        if (formData[field] === undefined || formData[field] === null || formData[field] === '') {
            return { success: false, error: `Validation Failed: Missing required group value '${field}'.` };
        }
    }

    // 2. Validate items array exists and isn't completely empty
    if (!Array.isArray(formData.items) || formData.items.length === 0) {
        return { success: false, error: "Validation Failed: An equipment group must contain at least one item variant." };
    }

    // 3. Construct unified class payload to ensure exact types
    const unifiedGroupPayload: UnifiedJsonEquipmentGroup = {
        groupCode: formData.groupCode,
        type: formData.type,
        serviceYear: Number(formData.serviceYear),
        nationality: formData.nationality,
        items: formData.items,
        ...(formData.behaviorKey && { behaviorKey: formData.behaviorKey }),
        ...(formData.range && { range: formData.range }),
        ...(formData.speed && { speed: formData.speed }),
        ...(Array.isArray(formData.evolutionLinks) && formData.evolutionLinks.length > 0 && { evolutionLinks: formData.evolutionLinks })
    };

    // 4. Persistence Block
    const targetFolder = path.resolve(envPath);
    const targetFilePath = path.join(targetFolder, 'equipment-generated.json');

    let outputCollection: UnifiedJsonEquipmentGroup[] = [];

    try {
        // Read file if it exists
        const fileContent = await fs.readFile(targetFilePath, 'utf8');
        outputCollection = JSON.parse(fileContent);
    } catch {
        // Falls back seamlessly to an empty collection if file is missing
        outputCollection = [];
    }

    // 5. Upsert tracking matching on groupCode
    const existingIndex = outputCollection.findIndex(
        group => group.groupCode === unifiedGroupPayload.groupCode
    );

    if (existingIndex !== -1) {
        outputCollection[existingIndex] = unifiedGroupPayload;
    } else {
        outputCollection.push(unifiedGroupPayload);
    }

    try {
        // 6. Commit beautiful human-readable JSON onto drive storage
        await fs.writeFile(targetFilePath, JSON.stringify(outputCollection, null, 4), 'utf8');

        return {
            success: true,
            filePath: targetFilePath
        };
    } catch (err: any) {
        return {
            success: false,
            error: `Write Failure: Unable to persist data to file system. ${err.message}`
        };
    }
}

export async function grabEnemyJsonSeed(rawInput: any): Promise<{ success: boolean; enemies?: any; error?: string; missingOrMalformedFiles?: string[]; }> {
    console.log(`[Retrieval Trace] Raw Input received for enemy seed:`, rawInput);
    //I am currently contemplating how to do this. Enemies seed json is split by ship type and by 'boss.'
    //Therefore the input is required. But theoretically, we should load them all at once first. 

    // 1. Runtime Validation & Future Filtering Roadmap
    const incomingString = typeof rawInput === 'object' && rawInput !== null ? rawInput.type : rawInput;
    const allowedCategories = [...SHIP_TYPE, 'boss'];
    const isAny = incomingString === 'any';

    if (!isAny && !allowedCategories.includes(incomingString as any)) {
        return {
            success: false,
            error: `[Validation Failure] Invalid Ship category: "${incomingString}". Allowed categories: ${allowedCategories.join(', ')}, any`
        };
    }

    // 2. Environment Path Verification
    const envPath = process.env.ENEMY_DATA_PATH;
    if (!envPath) {
        console.error('[Configuration Failure] ENEMY_DATA_PATH environment variable is missing.');
        return {
            success: false,
            error: `[System Error] Severe backend misconfiguration: Enemy data directory path is not set.`
        };
    }

    const folderPath = path.resolve(envPath);
    // Resolve targeted category files: single category vs. all categories + bosses
    const categoriesToLoad: string[] = isAny
        ? Array.from(new Set([...allowedCategories, 'boss']))
        : [incomingString];

    const aggregatedEnemies: any[] = [];
    const missingOrMalformedFiles: string[] = [];

    // 3. File I/O & Content Verification Phase
    for (const cat of categoriesToLoad) {
        // Direct 1:1 mapping with no string manipulation
        const specifiedFile = `enemy-${cat}.json`;
        const filePath = path.join(folderPath, specifiedFile);

        console.log(`[Retrieval] Attempting to retrieve enemy data from: ${filePath}`);

        let fileContent: string;
        try {
            fileContent = await fs.readFile(filePath, 'utf8');
        } catch (ioError: any) {
            console.warn(`[File System Warning] Skipping missing or unreadable file "${specifiedFile}": ${ioError.message}`);
            missingOrMalformedFiles.push(specifiedFile);
            continue;
        }

        try {
            const parsedObj = JSON.parse(fileContent);
            if (Array.isArray(parsedObj)) {
                aggregatedEnemies.push(...parsedObj);
            } else {
                aggregatedEnemies.push(parsedObj);
            }
        } catch (parseError: any) {
            console.warn(`[Malformed JSON Warning] Skipping file with corrupt JSON structure "${specifiedFile}": ${parseError.message}`);
            missingOrMalformedFiles.push(specifiedFile);
            continue;
        }
    }

    return {
        success: true,
        enemies: aggregatedEnemies,
        missingOrMalformedFiles: missingOrMalformedFiles.length > 0 ? missingOrMalformedFiles : undefined
    };
}

export async function appendEnemyJsonSeed(
    formData: any
): Promise<{ success: boolean; filePath?: string; error?: string }> {
    const envPath = process.env.ENEMY_DATA_PATH;
    if (!envPath) {
        throw new Error("Missing target execution environment key: ENEMY_DATA_PATH");
    }

    // -------------------------------------------------------------------------
    // 1. Strict Structural Validation (Stats are explicitly ignored)
    // -------------------------------------------------------------------------
    const classValidationErr = validateRequired(formData, ["shipClass", "shipType", ...BASE_STAT_KEYS]);
    if (classValidationErr) return { success: false, error: classValidationErr };

    if (Number(formData.hp) <= 0) {
        return { success: false, error: `Validation Failed: 'hp' must be greater than 0.` };
    }


    const rawVariants = formData.variants || [];
    if (!Array.isArray(rawVariants) || rawVariants.length === 0) {
        return { success: false, error: `Validation Failed: Enemy class must contain at least one variant entry.` };
    }

    for (const v of rawVariants) {
        // Only block on keys that break database relations or UI rendering
        const variantValidationErr = validateRequired(v, ["code", "name", "description"]);
        if (variantValidationErr) return { success: false, error: variantValidationErr };
    }

    // -------------------------------------------------------------------------
    // 2. Mappers
    // -------------------------------------------------------------------------\

    const hasValue = (val: any): boolean =>
        val !== undefined && val !== null && String(val).trim() !== "" && !Number.isNaN(Number(val));

    const mapPlayableStats = (pStats: any, parentSource: any) => {
        if (!pStats || typeof pStats !== "object") return undefined;

        const result: Record<string, number> = {
            ...extract(pStats, ["slotCount", ...BASE_STAT_KEYS], Number),
        };

        BASE_STAT_KEYS.forEach((baseKey) => {
            const capKey = STAT_CAP_KEYS[baseKey as BaseStatKey];
            const explicitCap = pStats[capKey];

            if (hasValue(explicitCap)) {
                result[capKey] = Number(explicitCap);
            } else {
                const baseVal = result[baseKey] ?? parentSource[baseKey];
                if (hasValue(baseVal)) {
                    result[capKey] = Number(baseVal);
                }
            }
        });

        return result as NonNullable<UnifiedJsonEnemyClass["playableStats"]>;
    };


    // -------------------------------------------------------------------------
    // 3. Payload Assembly 
    // -------------------------------------------------------------------------
    const unifiedClassPayload: UnifiedJsonEnemyClass = {
        shipClass: String(formData.shipClass),
        shipType: formData.shipType as ShipType,

        ...extract(formData, ENUMS, String) as any,
        ...extract(formData, [...METRICS, ...BASE_STAT_KEYS], Number) as any,

        playableStats: mapPlayableStats(formData.playableStats, formData),

        // Provide a fallback of 0 for slotCount if undefined to prevent mapSlots from failing
        defaultEquipmentSlots: mapSlots(formData.defaultEquipmentSlots, Number(formData.slotCount || 0)),

        variants: rawVariants.map((v: any): JsonEnemyVariant => {
            const variantSlotLimit = v.slotCount !== undefined ? Number(v.slotCount) : Number(formData.slotCount || 0);

            return {
                code: String(v.code),
                name: String(v.name),
                description: String(v.description),

                ...(v.isPlayable !== undefined && { isPlayable: Boolean(v.isPlayable) }),

                ...extract(v, ENUMS, String),
                ...extract(v, [...BASE_STAT_KEYS, ...METRICS], Number),

                playableStats: mapPlayableStats(v.playableStats, v),
                defaultEquipmentSlots: v.defaultEquipmentSlots
                    ? mapSlots(v.defaultEquipmentSlots, variantSlotLimit)
                    : undefined,
            };
        }),
    };

    // -------------------------------------------------------------------------
    // 4. File System Persistence
    // -------------------------------------------------------------------------
    const targetFolder = path.resolve(envPath);
    const safeFileName = `enemy-generated.json`;//`enemy-${formData.shipType.toLowerCase()}.json`;
    const targetFilePath = path.join(targetFolder, safeFileName);

    let outputCollection: UnifiedJsonEnemyClass[] = [];
    try {
        const fileContent = await fs.readFile(targetFilePath, "utf8");
        outputCollection = JSON.parse(fileContent);
    } catch {
        outputCollection = [];
    }

    const existingIndex = outputCollection.findIndex((item) => item.shipClass === unifiedClassPayload.shipClass);
    if (existingIndex !== -1) {
        outputCollection[existingIndex] = unifiedClassPayload;
    } else {
        outputCollection.push(unifiedClassPayload);
    }

    await fs.writeFile(targetFilePath, JSON.stringify(outputCollection, null, 4), "utf8");

    return { success: true, filePath: targetFilePath };
}
export async function grabWorldJsonSeed(rawInput: any): Promise<{
    success: boolean;
    worlds?: any;
    error?: string;
    missingOrMalformedFiles?: string[];
}> {
    console.log(`[Retrieval Trace] Raw Input received:`, rawInput);

    // Toggle flag: false = single combined file, true = split individual world files
    const USE_SPLIT_WORLD_FILES = false;
    const VALID_WORLD_IDS = ['1', '2', '3', '4', '5', '6', '7'];

    // 1. Runtime Validation & Normalization of Input
    // Handles strings, numbers, arrays, or objects like { ids: [...] } or { worldId: ... }
    const inputVal = typeof rawInput === 'object' && rawInput !== null
        ? (rawInput.ids || rawInput.worldId || rawInput.type || 'any')
        : rawInput;

    const isAny = inputVal === 'any' || inputVal === undefined || inputVal === null;
    const requestedIds: string[] = isAny
        ? VALID_WORLD_IDS
        : Array.isArray(inputVal)
            ? inputVal.map(String)
            : [String(inputVal)];

    // Validate that all requested world IDs are within bounds (1-7)
    for (const id of requestedIds) {
        if (!VALID_WORLD_IDS.includes(id)) {
            return {
                success: false,
                error: `[Validation Failure] Invalid world ID: "${id}". Allowed IDs: 1-7, any`
            };
        }
    }

    // 2. Environment Path Verification
    const envPath = process.env.WORLD_DATA_PATH;
    if (!envPath) {
        console.error('[Configuration Failure] WORLD_DATA_PATH environment variable is missing.');
        return {
            success: false,
            error: `[System Error] Severe backend misconfiguration: Data directory path is not set.`
        };
    }

    const folderPath = path.resolve(envPath);
    const missingOrMalformedFiles: string[] = [];

    // 3. File I/O Logic (Single File vs Split Files Toggle)
    if (!USE_SPLIT_WORLD_FILES) {
        // --- MODE A: Single Combined File (Current Setup) ---
        const combinedFileName = 'worlds.json';
        const filePath = path.join(folderPath, combinedFileName);

        console.log(`[Retrieval] Attempting to retrieve all world data from combined file: ${filePath}`);

        let fileContent: string;
        try {
            fileContent = await fs.readFile(filePath, 'utf8');
        } catch (ioError: any) {
            console.error(`[File System Error] Failed to read combined world file "${combinedFileName}": ${ioError.message}`);
            return {
                success: false,
                error: `[File System Error] Missing or unreadable combined world file: ${combinedFileName}`,
                missingOrMalformedFiles: [combinedFileName]
            };
        }

        try {
            const parsedData = JSON.parse(fileContent);
            const worldsArray = Array.isArray(parsedData) ? parsedData : (parsedData.worlds || [parsedData]);

            // Filter down to only the requested world IDs
            const filteredWorlds = worldsArray.filter((w: any) => requestedIds.includes(String(w.id)));

            return {
                success: true,
                worlds: filteredWorlds
            };
        } catch (parseError: any) {
            console.error(`[Malformed JSON Error] Corrupt JSON structure in "${combinedFileName}": ${parseError.message}`);
            return {
                success: false,
                error: `[Malformed JSON Error] File "${combinedFileName}" has invalid JSON.`,
                missingOrMalformedFiles: [combinedFileName]
            };
        }

    } else {
        // --- MODE B: Split Files (Toggle = true) ---
        const aggregatedWorlds: any[] = [];

        for (const idStr of requestedIds) {
            const specifiedFile = `world-${idStr}.json`;
            const filePath = path.join(folderPath, specifiedFile);

            console.log(`[Retrieval] Attempting to retrieve world data from: ${filePath}`);

            let fileContent: string;
            try {
                fileContent = await fs.readFile(filePath, 'utf8');
            } catch (ioError: any) {
                console.warn(`[File System Warning] Skipping missing or unreadable file "${specifiedFile}": ${ioError.message}`);
                missingOrMalformedFiles.push(specifiedFile);
                continue;
            }

            try {
                const parsedObj = JSON.parse(fileContent);
                if (Array.isArray(parsedObj)) {
                    aggregatedWorlds.push(...parsedObj);
                } else {
                    aggregatedWorlds.push(parsedObj);
                }
            } catch (parseError: any) {
                console.warn(`[Malformed JSON Warning] Skipping file with corrupt JSON structure "${specifiedFile}": ${parseError.message}`);
                missingOrMalformedFiles.push(specifiedFile);
                continue;
            }
        }

        return {
            success: true,
            worlds: aggregatedWorlds,
            missingOrMalformedFiles: missingOrMalformedFiles.length > 0 ? missingOrMalformedFiles : undefined
        };
    }
}

export async function appendWorldJsonSeed(
    formData: any
): Promise<{ success: boolean; filePath?: string; error?: string }> {
    const envPath = process.env.WORLD_DATA_PATH;
    if (!envPath) {
        throw new Error("Missing target execution environment key: WORLD_DATA_PATH");
    }

    // -------------------------------------------------------------------------
    // 1. Strict Structural Validation
    // -------------------------------------------------------------------------
    if (!formData || typeof formData !== "object") {
        return { success: false, error: "Validation Failed: Invalid world payload." };
    }

    const worldId = Number(formData.id);
    if (!Number.isInteger(worldId) || worldId <= 0) {
        return { success: false, error: "Validation Failed: 'id' must be a positive integer." };
    }

    if (!formData.name || String(formData.name).trim() === "") {
        return { success: false, error: "Validation Failed: World 'name' is required." };
    }

    const rawStages = Array.isArray(formData.stages) ? formData.stages : [];
    for (let i = 0; i < rawStages.length; i++) {
        const s = rawStages[i];
        if (!s || !s.name || String(s.name).trim() === "") {
            return {
                success: false,
                error: `Validation Failed: Stage #${i + 1} is missing a 'name'.`,
            };
        }
        if (s.stageType && !WORLD_STAGE_TYPES.includes(s.stageType)) {
            return {
                success: false,
                error: `Validation Failed: Stage "${s.name}" has invalid stageType "${s.stageType}".`,
            };
        }
    }

    // -------------------------------------------------------------------------
    // 2. Mappers & Sanitization (Strips DB timestamps & cleans routing rules)
    // -------------------------------------------------------------------------
    const mapBridges = (rawBridges: any, validNodeIds: Set<string>): MapBridge[] => {
        if (!Array.isArray(rawBridges)) return [];

        const filtered = rawBridges
            .filter(
                (b: any) =>
                    b &&
                    validNodeIds.has(String(b.from)) &&
                    validNodeIds.has(String(b.to)) &&
                    String(b.from) !== String(b.to)
            )
            .map((b: any) => ({
                from: String(b.from),
                to: String(b.to),
                ...(b.condition !== undefined && b.condition !== null && String(b.condition).trim() !== ""
                    ? { condition: String(b.condition).trim() }
                    : {}),
            }));

        // Count outgoing branches per source node so condition only persists on multi-branch nodes
        const outgoingCounts = new Map<string, number>();
        for (const b of filtered) {
            outgoingCounts.set(b.from, (outgoingCounts.get(b.from) || 0) + 1);
        }

        return filtered.map((b) => {
            if ((outgoingCounts.get(b.from) || 0) <= 1) {
                const { condition: _dropped, ...singleBridge } = b;
                return singleBridge;
            }
            return b;
        });
    };

    const mapNodes = (rawNodes: any, bridges: MapBridge[]): MapNode[] => {
        if (!Array.isArray(rawNodes)) return [];

        return rawNodes.map((n: any, idx: number): MapNode => {
            const id = String(n.id ?? idx + 1);
            const nodeType = (n.nodeType || "normal") as WorldNodeType;
            const outgoingCount = bridges.filter((b) => b.from === id).length;

            const mapped: MapNode = {
                id,
                nodeCode: String(n.nodeCode || ""),
                nodeType,
                nodeIndex: Number(n.nodeIndex ?? idx + 1),
                ...(n.isStart !== undefined && { isStart: Boolean(n.isStart) }),
                x: Number(n.x ?? 0),
                y: Number(n.y ?? 0),
            };

            // Only keep routeMode on routing nodes with >1 outgoing branch
            if (nodeType === "routing" && outgoingCount > 1) {
                mapped.routeMode = n.routeMode === "manual" ? "manual" : "auto";
            }

            // Only keep encounterPool on normal/boss nodes
            if (nodeType === "normal" || nodeType === "boss") {
                mapped.encounterPool = n.encounterPool ?? "";
            }

            return mapped;
        });
    };

    // -------------------------------------------------------------------------
    // 3. Payload Assembly
    // -------------------------------------------------------------------------
    const mappedStages: WorldStageData[] = rawStages.map((s: any, idx: number): WorldStageData => {
        const rawNodeList = Array.isArray(s.nodes) ? s.nodes : [];
        const validNodeIds = new Set<string>(
            rawNodeList.map((n: any, nIdx: number) => String(n.id ?? nIdx + 1))
        );

        const bridges = mapBridges(s.bridges, validNodeIds);
        const nodes = mapNodes(rawNodeList, bridges);
        const recommendedFleetStats = sanitizeRecommendedFleetStats(
            s.recommendedFleetStats
        )
        return {
            id: Number(s.id ?? idx + 1),
            name: String(s.name).trim(),
            ...(s.description !== undefined &&
                s.description !== null &&
                String(s.description).trim() !== "" && {
                description: String(s.description),
            }),
            stageType: (s.stageType || "normal") as WorldStageType,
            clearsRequired: Math.max(1, Number(s.clearsRequired ?? 1)),
            hasBossHealthBar: Boolean(s.hasBossHealthBar),
            nodeCount: nodes.length,
            nodes,
            bridges,
            recommendedFleetStats
        };
    });

    const unifiedWorldPayload: WorldTemplateData = {
        id: worldId,
        name: String(formData.name).trim(),
        ...(formData.description !== undefined &&
            formData.description !== null &&
            String(formData.description).trim() !== "" && {
            description: String(formData.description),
        }),
        stages: mappedStages,
    };

    // -------------------------------------------------------------------------
    // 4. File System Persistence (Upsert by World ID into worlds.json)
    // -------------------------------------------------------------------------
    const targetFolder = path.resolve(envPath);
    await fs.mkdir(targetFolder, { recursive: true });

    const safeFileName = "worlds-generated.json";
    const targetFilePath = path.join(targetFolder, safeFileName);

    let outputCollection: WorldTemplateData[] = [];
    try {
        const fileContent = await fs.readFile(targetFilePath, "utf8");
        const parsed = JSON.parse(fileContent);
        outputCollection = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.worlds)
                ? parsed.worlds
                : [];
    } catch {
        outputCollection = [];
    }

    const existingIndex = outputCollection.findIndex((item) => Number(item.id) === worldId);
    if (existingIndex !== -1) {
        outputCollection[existingIndex] = unifiedWorldPayload;
    } else {
        outputCollection.push(unifiedWorldPayload);
    }

    outputCollection.sort((a, b) => a.id - b.id);

    await fs.writeFile(targetFilePath, JSON.stringify(outputCollection, null, 4), "utf8");

    return { success: true, filePath: targetFilePath };
}

/**
* DEV/ADMIN ONLY: Backfills and synchronizes the `nextShipId` counter 
* for all users based on their actual highest roster entry.
* 
* Run this to permanently align your database profile counters and 
* bypass the need for lazy-backfilling checks over time.
*/

export async function devBackfillAllPlayerShipCounters(tx: any): Promise<{ updatedCount: number }> {
    // 1. Fetch the absolute highest playerShipId currently in use for every single user
    const actualRosterMaxes = await tx
        .select({
            userId: rosterEntries.userId,
            realMax: max(rosterEntries.playerShipId),
        })
        .from(rosterEntries)
        .groupBy(rosterEntries.userId);

    let updatedCount = 0;

    // 2. Update each user's profile to match their true next ship ID
    for (const record of actualRosterMaxes) {
        if (!record.userId || record.realMax === null) continue;

        // The next ship ID should be (current maximum + 1)
        const trueNextId = record.realMax + 1;

        // Only update if the database counter is lagging behind the actual roster maximum
        const result = await tx
            .update(playerProfiles)
            .set({ nextShipId: trueNextId })
            .where(
                and(
                    eq(playerProfiles.userId, record.userId),
                    lt(playerProfiles.nextShipId, trueNextId) // Protection: Don't downgrade any already-advanced counters
                )
            );

        // If a row was affected, count it
        if (result.rowCount && result.rowCount > 0) {
            updatedCount++;
        }
    }

    return { updatedCount };
}


/**
 * DEV/ADMIN ONLY: Scans the entire `playerEquipment` table and synchronizes 
 * `playerDiscoveredEquipment` for all players in one optimized batch.
 *
 * Run this when deploying this feature to instantly populate legacy profiles.
 */
export async function devBackfillAllDiscoveredEquipment(tx: any): Promise<{ insertedCount: number }> {
    // 1. Grab all unique combinations of owned gear across all players
    const uniqueOwnedGear = tx
        .selectDistinct({
            userId: playerEquipment.userId,
            equipmentTemplateCode: playerEquipment.equipmentTemplateCode,
        })
        .from(playerEquipment)
        .as('unique_owned_gear');

    // 2. Insert them directly into the discovery tracking table
    // Any existing records will be cleanly skipped via ON CONFLICT DO NOTHING
    const result = await tx
        .insert(playerDiscoveredEquipment)
        .select(uniqueOwnedGear)
        .onConflictDoNothing();

    return {
        insertedCount: result.rowCount ?? 0,
    };
}



/**
 * Developer Utility: Replaces all references to an old equipment template code
 * with a new equipment template code, then deletes the old equipment template.
 *
 * @param oldCode The deprecated equipment template code to remove (e.g., "wpn_old_127mm")
 * @param newCode The target equipment template code to replace it with (e.g., "wpn_new_127mm")
 */
export async function replaceAndMigrateEquipmentTemplate(
    oldCode: string,
    newCode: string
) {
    console.log(`Starting replacement: "${oldCode}" -> "${newCode}"...`);

    return await db.transaction(async (tx) => {
        // 1. Verify target new equipment template exists
        const newTemplate = await tx.query.equipmentTemplates.findFirst({
            where: eq(equipmentTemplates.code, newCode),
        });

        if (!newTemplate) {
            throw new Error(`Target replacement equipment template code "${newCode}" does not exist.`);
        }

        // 2. Update shipTemplateEquipmentSlots references
        const updatedSlots = await tx
            .update(shipTemplateEquipmentSlots)
            .set({ defaultEquipmentTemplateCode: newCode })
            .where(eq(shipTemplateEquipmentSlots.defaultEquipmentTemplateCode, oldCode))
            .returning({ shipTemplateCode: shipTemplateEquipmentSlots.shipTemplateCode });

        console.log(`Updated ${updatedSlots.length} ship template slot references.`);

        // -------------------------------------------------------------------------
        // NOTE: If you have player equipment instances (e.g., playerEquipment.equipmentTemplateCode)
        // or equipment recipes referencing this code, add their updates here:
        //
        await tx.update(playerEquipment)
            .set({ equipmentTemplateCode: newCode })
            .where(eq(playerEquipment.equipmentTemplateCode, oldCode));

        // await tx.update(rosterEquipmentAssignments)
        // .set({ equipmentTemplateCode: newCode })
        // .where(eq(playerEquipment.equipmentTemplateCode, oldCode));
        // -------------------------------------------------------------------------

        // 3. Safe to delete the original deprecated template record
        const deletedTemplate = await tx
            .delete(equipmentTemplates)
            .where(eq(equipmentTemplates.code, oldCode))
            .returning({ code: equipmentTemplates.code });

        if (deletedTemplate.length === 0) {
            console.warn(`Warning: Deprecated template "${oldCode}" was not found in equipmentTemplates table (may have already been deleted).`);
        } else {
            console.log(`Successfully deleted deprecated equipment template: "${oldCode}".`);
        }

        return {
            success: true,
            updatedSlotsCount: updatedSlots.length,
            deletedTemplateCode: oldCode,
        };
    });
}



export interface GlobalMatch {
    tableName: string;
    columnName: string;
    matchCount: number;
    sampleRows: Record<string, any>[];
}

/**
 * Dynamically queries Postgres metadata and searches EVERY text/character column 
 * across ALL tables in the database for an exact string match.
 *
 * @param targetValue Exact string value to search for (e.g. "wpn_dd_127mm_twin_1928_base")
 * @param schema Public or custom DB schema name (defaults to "public")
 */
export async function searchDatabaseForExactString(
    targetValue: string,
    schemaName: string = "public"
): Promise<GlobalMatch[]> {
    console.log(`🔍 Querying Postgres information_schema...`);
    console.log(`Scanning schema "${schemaName}" for exact string: "${targetValue}"\n`);

    // 1. Fetch all string-based columns across all user tables in the database
    const columnsQuery = sql`
        SELECT table_name, column_name 
        FROM information_schema.columns 
        WHERE table_schema = ${schemaName}
          AND data_type IN ('text', 'character varying', 'character', 'user-defined')
        ORDER BY table_name, column_name;
    `;

    // postgres.js returns an array directly, not { rows: [...] }
    const textColumns = await db.execute<{ table_name: string; column_name: string }>(columnsQuery);

    console.log(`Found ${textColumns.length} text/varchar columns across the database. Commencing dynamic scan...\n`);

    const matches: GlobalMatch[] = [];

    // 2. Iterate through every column found in information_schema and check for matches
    for (const col of textColumns) {
        const tableName = col.table_name;
        const columnName = col.column_name;

        try {
            // Dynamic query: SELECT * FROM "schemaName"."tableName" WHERE "columnName" = 'targetValue'
            const query = sql.raw(`
                SELECT * FROM "${schemaName}"."${tableName}" 
                WHERE "${columnName}" = '${targetValue.replace(/'/g, "''")}' 
                LIMIT 5;
            `);

            const resultRows = await db.execute<Record<string, any>>(query);

            if (resultRows.length > 0) {
                // Get total match count for this column
                const countQuery = sql.raw(`
                    SELECT COUNT(*)::int as total FROM "${schemaName}"."${tableName}" 
                    WHERE "${columnName}" = '${targetValue.replace(/'/g, "''")}';
                `);
                const countResult = await db.execute<{ total: number }>(countQuery);
                const totalMatches = countResult[0]?.total || resultRows.length;

                matches.push({
                    tableName,
                    columnName,
                    matchCount: totalMatches,
                    sampleRows: Array.from(resultRows)
                });
            }
        } catch (err) {
            // Skips views/enums or columns with strict cast restrictions if encountered
            continue;
        }
    }
    return matches;
}


async function devSeedShipIntoRoster(shipTemplateCode: string, userId: number) {
    const desiredShip = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, shipTemplateCode) });
    if (!desiredShip) {
        throw new Error("Ship Template does not exist.")
    }

    let nextPlayerShipID = await calculateHighestPlayerShipID(userId)

    await db.insert(rosterEntries)
        .values({
            userId: userId,
            playerShipId: nextPlayerShipID,
            shipTemplateCode: desiredShip.code,
            level: 1,
            currentFirepower: desiredShip.firepower,
            currentTorpedo: desiredShip.torpedo,
            currentAa: desiredShip.aa,
            currentArmor: desiredShip.armor,
            currentEvasion: desiredShip.evasion,
            currentAsw: desiredShip.asw,
            currentLos: desiredShip.los,
            currentLuck: desiredShip.luck,
            maxHp: desiredShip.hp,
            currentHp: desiredShip.hp,
            currentFuel: desiredShip.totalFuel,
            currentAmmo: desiredShip.totalAmmo,
            currentAircraftCount: desiredShip.aircraftCount,
            maxAircraftCount: desiredShip.aircraftCount,

            isLocked: false,
        })
        .onConflictDoUpdate({
            target: [
                rosterEntries.userId,
                rosterEntries.playerShipId
            ],
            set: syncColumnsOnConflict(rosterEntries, ['userId', 'createdAt'])
        });
    ;
}

const isDisabled = true
// Direct CLI Execution:
if (!isDisabled) {
    if (process.argv[1] === fileURLToPath(import.meta.url)) {

        devSeedShipIntoRoster("united_states_langley_1920_base", 26)


        if (process.argv[2] === "replace") {
            const OLD_CODE = "wpn_dd_127mm_twin_mk2";
            const NEW_CODE = "wpn_dd_127mm/50_type3_twin";

            replaceAndMigrateEquipmentTemplate(OLD_CODE, NEW_CODE)
                .then((res) => {
                    console.log("Migration finished successfully:", res);
                    process.exit(0);
                })
                .catch((err) => {
                    console.error("Migration failed:", err);
                    process.exit(1);
                });
        }
        else if (process.argv[2] === "scan") {
            const targetValue = "wpn_dd_127mm/50_type3_twin";

            searchDatabaseForExactString(targetValue)
                .then((matches) => {
                    console.log(`=======================================================`);
                    console.log(`🎯 DATABASE SCAN COMPLETE FOR: "${targetValue}"`);
                    console.log(`=======================================================\n`);

                    if (matches.length === 0) {
                        console.log("No occurrences found anywhere in the entire database.");
                    } else {
                        let grandTotal = 0;
                        matches.forEach((m) => {
                            grandTotal += m.matchCount;
                            console.log(`📍 TABLE: "${m.tableName}" | COLUMN: "${m.columnName}"`);
                            console.log(`   Matches Found: ${m.matchCount}`);
                            console.log(`   Sample Record:`, JSON.stringify(m.sampleRows[0], null, 2));
                            console.log(`-------------------------------------------------------`);
                        });
                        console.log(`\nTOTAL OCCURRENCES ACROSS DATABASE: ${grandTotal}`);
                    }
                    process.exit(0);
                })
                .catch((err) => {
                    console.error("Database scan failed:", err);
                    process.exit(1);
                });
        }
        process.exit(0);
    }

}
//pnpm exec tsx src/services/developer.service.ts  to run in terminal. Recommended to be already in /apps/server.