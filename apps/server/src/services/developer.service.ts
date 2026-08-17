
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
    playerEquipment
} from '../db/schema';
import { db } from '../db/client'; // Adjust path to your drizzle client

import fs from 'fs/promises';
import path from 'path';
import {EquipmentFamilyData as UnifiedJsonEquipmentGroup, UnifiedShipJsonClass} from '@deephorizon/shared'
import { max, and, eq, lt } from 'drizzle-orm';

export async function getMetaData() {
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
    return {
        shipTypes,
        nationalities,
        speeds,
        ranges,
        equipmentTypes,
        equipBehaviorKeyTypes,
        equipmentTemplates: availableTemplates,
        resourceTypes: resourceValues
    };
}

export async function grabShipJsonSeed(rawInput: any): Promise<{ success: boolean; ships?: string; error?: string }> {
    console.log(`[Retrieval Trace] Raw Input received:`, rawInput);
    // 1. Runtime Validation: Extract the string and check it against the enum values
    // If they passed an object like { type: 'cargo' }, extract it, otherwise assume it's a raw string
    const incomingString = typeof rawInput === 'object' && rawInput !== null ? rawInput.type : rawInput;

    const validShipTypes = shipTypeEnum.enumValues

    if (!validShipTypes.includes(incomingString as any)) {
        return {
            success: false,
            error: `[Validation Failure] Invalid ship type: "${incomingString}". Allowed types: ${validShipTypes.join(', ')}`
        };
    }
    // TypeScript now safely treats this as a validated shipTypeEnum
    const shipType = incomingString as typeof shipTypeEnum;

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
    const formattedShipType = (shipType as unknown as string).replaceAll('_', '-');
    const specifiedFile = `ships-${formattedShipType}s.json`;
    const filePath = path.join(folderPath, specifiedFile);

    console.log(`[Retrieval] Attempting to retrieve ship data from: ${filePath}`);

    // 3. File I/O Phase with granular tracing
    // Directly attempt to read the file.
    // This is faster and more efficient than scanning the whole directory.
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
            ships: parsedObj // Fastify will stream this natively as a beautiful, clean JSON array
        };
    } catch (parseError: any) {
        console.error(`[Malformed JSON Corruption] Target file "${specifiedFile}" contains invalid formatting structure near offset positions:`, parseError);
        return {
            success: false,
            error: `[Data Corruption] File loaded successfully, but failed formatting validation tests: ${parseError.message}`
        };
    }
}


export async function appendShipJsonSeed(
    formData: any
): Promise<{ success: boolean; filePath?: string; error?: string }> {
    const envPath = process.env.SHIP_DATA_PATH;
    if (!envPath) {
        throw new Error("Missing target execution environment key: SHIP_DATA_PATH");
    }

    // -------------------------------------------------------------------------
    // 1. Core Structural Validation
    // -------------------------------------------------------------------------
    const requiredFields = ["shipClass", "shipType", "nationality", "launchYear", "rarity", "slotCount"];
    for (const field of requiredFields) {
        if (formData[field] === undefined || formData[field] === null || formData[field] === "") {
            return { success: false, error: `Validation Failed: Missing required core value '${field}'.` };
        }
    }

    if (formData.hp === undefined || formData.hp === null || Number(formData.hp) <= 0) {
        return { success: false, error: `Validation Failed: 'hp' must be provided and must be greater than 0.` };
    }

    // Comprehensive Stat Cap Validation
    const cappedStats = ["firepower", "torpedo", "aa", "armor", "evasion", "asw", "los", "luck"];
    for (const stat of cappedStats) {
        const baseValue = formData[stat];
        const capKey = `cap${stat === "aa" || stat === "los" || stat === "asw" ? stat.toUpperCase() : stat.charAt(0).toUpperCase() + stat.slice(1)}`;
        const capValue = formData[capKey];

        if (baseValue === undefined || baseValue === null || capValue === undefined || capValue === null) {
            return { success: false, error: `Validation Failed: Missing base stat or cap value for '${stat}'.` };
        }

        if (Number(baseValue) > Number(capValue)) {
            return {
                success: false,
                error: `Validation Failed: Base stat '${stat}' (${baseValue}) exceeds its ceiling cap '${capKey}' (${capValue}).`,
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

    const mapCosts = (costs: any) => {
        if (!costs || !Array.isArray(costs) || costs.length === 0) return undefined;
        return costs.map((cost: any) => ({
            resourceType: cost.resourceType as ResourceTypeEnum,
            amount: Number(cost.amount),
        }));
    };

    const mapSlots = (slots: any, maxSlots: number) => {
        if (!slots || !Array.isArray(slots) || slots.length === 0) return undefined;
        return slots
            .filter((slot: any) => Number(slot.slotIndex) < maxSlots)
            .map((slot: any) => ({
                slotIndex: Number(slot.slotIndex),
                equipmentCode: String(slot.equipmentCode),
            }));
    };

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
        airplaneCount: Number(formData.airplaneCount || 0),
        isBaseForm: formData.isBaseForm !== undefined && formData.isBaseForm !== null ? Boolean(formData.isBaseForm) : undefined,

        // Base Stats
        hp: Number(formData.hp),
        // capHP: Number(formData.capHP),
        firepower: Number(formData.firepower),
        torpedo: Number(formData.torpedo),
        aa: Number(formData.aa),
        armor: Number(formData.armor),
        evasion: Number(formData.evasion),
        asw: Number(formData.asw),
        los: Number(formData.los),
        luck: Number(formData.luck),

        // Caps
        maxBonusCapHP:Number(formData.maxBonusCapHP),
        capFirepower: Number(formData.capFirepower),
        capTorpedo: Number(formData.capTorpedo),
        capAA: Number(formData.capAA),
        capArmor: Number(formData.capArmor),
        capEvasion: Number(formData.capEvasion),
        capASW: Number(formData.capASW),
        capLOS: Number(formData.capLOS),
        capLuck: Number(formData.capLuck),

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
                toLaunchYear: evo.toLaunchYear ? Number(evo.toLaunchYear) : undefined,
                requiredShipLevel: evo.requiredShipLevel ? Number(evo.requiredShipLevel) : undefined,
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
                originalShipCode: originalShipCode ? String(originalShipCode) : undefined, // <--- 2. Add it here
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
                        requiredShipLevel: evo.requiredShipLevel !== undefined && evo.requiredShipLevel !== null ? Number(evo.requiredShipLevel) : 1,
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


    /**
 * DEV/ADMIN ONLY: Backfills and synchronizes the `nextShipId` counter 
 * for all users based on their actual highest roster entry.
 * 
 * Run this to permanently align your database profile counters and 
 * bypass the need for lazy-backfilling checks over time.
 */

export async function devBackfillAllPlayerShipCounters(tx: any): Promise < { updatedCount: number } > {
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
    for(const record of actualRosterMaxes) {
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