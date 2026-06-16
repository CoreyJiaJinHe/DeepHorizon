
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
    shipEquipmentRestrictions
} from "../schema";
import { promises as fs } from 'fs';
import path from 'path';
import { db } from "../client"
import { eq, sql,InferInsertModel  } from "drizzle-orm"


export async function seedShip() {
    await db.insert(shipTemplates).values([
        {
            code: "japan_fubuki_1927_base",
            name: "Fubuki",
            launchYear: 1927,
            description: "Starter destroyer template",
            rarity: 2,
            shipType: "destroyer",
            shipClass: "Fubuki",
            nationality: 'Japan',
            firepower: 12,
            torpedo: 24,
            aa: 10,
            armor: 9,
            hp: 15,
            evasion: 18,
            airplaneCount: 0,
            asw: 20,
            speed: "fast",
            los: 7,
            range: "short",
            luck: 10,
            capFirepower: 69,
            capTorpedo: 89,
            capAA: 59,
            capArmor: 49,
            capEvasion: 89,
            capASW: 79,
            capLOS: 49,
            capLuck: 49,
            totalFuel: 15,
            totalAmmo: 15,
            weight: 8,
            slotCount: 3,
        },
        {
            code: "japan_akagi_1925_base",
            name: "Akagi",
            launchYear: 1925,
            description: "Starter carrier template",
            rarity: 4,
            shipType: "aircraft_carrier",
            shipClass: "Akagi",
            nationality: 'Japan',
            firepower: 0,
            torpedo: 0,
            aa: 28,
            armor: 32,
            hp: 44,
            evasion: 20,
            airplaneCount: 72,
            asw: 0,
            speed: "fast",
            los: 42,
            range: "long",
            luck: 12,
            capFirepower: 59,
            capTorpedo: 0,
            capAA: 119,
            capArmor: 89,
            capEvasion: 79,
            capASW: 0,
            capLOS: 99,
            capLuck: 69,
            totalFuel: 60,
            totalAmmo: 60,
            weight: 36,
            slotCount: 4,
        },
    ]).onConflictDoUpdate({
        target: shipTemplates.code,
        set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
    });

}

export async function seedShipTemplateEquipmentSlots() {
    const fubukiTemplate = await db.query.shipTemplates.findFirst({
        where: eq(shipTemplates.code, "japan_fubuki_1927_base")
    });
    const akagiTemplate = await db.query.shipTemplates.findFirst({
        where: eq(shipTemplates.code, "japan_akagi_1925_base")
    });

    // 2. Fetch the newly seeded default equipment templates
    const destroyerGun = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin")
    });
    const basicFighter = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_ac_type0_fighter")
    });

    if (!fubukiTemplate || !akagiTemplate || !destroyerGun || !basicFighter) {
        throw new Error("Required baseline ship or equipment templates are missing for slot seeding.");
    }

    const templates = [fubukiTemplate, akagiTemplate];

    // 3. Build the payload, mapping specific gear to Slot 0
    const equipmentSlotsToInsert = templates.flatMap((template) =>
        Array.from({ length: template.slotCount }, (_, index) => {
            let defaultEquipmentId: number | null = null;

            // Fubuki gets the Twin Gun in slot 0
            if (template.code === "japan_fubuki_1927_base" && index === 0) {
                defaultEquipmentId = destroyerGun.id;
            }
            // Akagi gets the Fighter in slot 0
            else if (template.code === "japan_akagi_1925_base" && index === 0) {
                defaultEquipmentId = basicFighter.id;
            }

            return {
                shipTemplateId: template.id,
                slotIndex: index,
                defaultEquipmentTemplateId: defaultEquipmentId, // Pass the foreign key here!
            };
        })
    );

    await db.insert(shipTemplateEquipmentSlots)
        .values(equipmentSlotsToInsert)
        .onConflictDoUpdate({
            target: [shipTemplateEquipmentSlots.shipTemplateId, shipTemplateEquipmentSlots.slotIndex],
            // Update the equipment if the slot relationship already exists
            set: {
                defaultEquipmentTemplateId: sql`EXCLUDED.default_equipment_template_id`
            },
        });
}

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

    // ==========================================
    // UPDATED: Global Modification Blueprints
    // ==========================================
    tiers?: {
        tierIndex: number;
        suffix: string;
        launchYearFallback: number;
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

    // Optional collection of variations / sister vessels
    variants?: {
        name: string;
        launchYear: number;
        suffix?: string; // e.g. "Mk2" or "Kai"
        nationality?: typeof shipNationalityEnum.enumValues[number];
        slotCount?: number;
        rarity?: number;
        
        // Optional flat stat overrides
        hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
        capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
        airplaneCount?: number;

        allowedEquipmentTypes?: typeof equipmentTagEnum.enumValues[number][]; 
        defaultEquipmentSlots?: JsonSlotAssignment[];

        // ==========================================
        // UPDATED: Sister-Specific Filters
        // ==========================================
        disabledTiers?: number[];
        tierLaunchYears?: Record<string, number>; // Maps tierIndex string keys to specific years, e.g. { "2": 1945 }
    }[];
}

export interface FlatShipExtraction {
    modelRow: typeof shipTemplates.$inferInsert;
    equipmentSlots: JsonSlotAssignment[];
    allowedEquipmentTypes: typeof equipmentTagEnum.enumValues[number][];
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
            : [{ 
                name: classNode.shipClass, 
                launchYear: classNode.launchYear, 
                disabledTiers: [], 
                tierLaunchYears: {} 
              } as unknown as NonNullable<UnifiedJsonClass['variants']>[number]];

        // Step C: Execute Uniform Matrix generation loop
        for (const variant of activeVariants) {
            for (const tier of activeTiers) {
                
                // Historical Filter Guard: Skip generation if this specific unit explicitly skipped this upgrade path
                if (variant.disabledTiers?.includes(tier.tierIndex)) {
                    continue; 
                }

                const finalNation = variant.nationality ?? classNode.nationality;
                
                const computedName = tier.suffix && tier.suffix.trim() !== ""
                    ? `${variant.name} ${tier.suffix.trim()}`
                    : variant.name;

                // Handle timeline resolution
                //Fall back to classNode.launchYear if variant.launchYear is missing or undefined
                let computedLaunchYear = tier.tierIndex === 1 ? (variant.launchYear ?? classNode.launchYear) : tier.launchYearFallback;
                if (variant.tierLaunchYears && variant.tierLaunchYears[tier.tierIndex]) {
                    computedLaunchYear = variant.tierLaunchYears[tier.tierIndex];
                }

                // Core stat assignment hierarchy (Global Tier Overrides > Variant Quirks > Base Class Stats)
                const hybridData: Omit<UnifiedJsonClass, 'variants' | 'tiers'> = {
                    shipClass: classNode.shipClass,
                    shipType: classNode.shipType,
                    nationality: finalNation,
                    launchYear: computedLaunchYear,
                    speed: classNode.speed,
                    range: classNode.range,
                    totalFuel: classNode.totalFuel,
                    totalAmmo: classNode.totalAmmo,
                    weight: classNode.weight,
                    
                    rarity: tier.statOverrides.rarity ?? variant.rarity ?? classNode.rarity,
                    slotCount: tier.statOverrides.slotCount ?? variant.slotCount ?? classNode.slotCount,
                    
                    hp: tier.statOverrides.hp ?? variant.hp ?? classNode.hp,
                    firepower: tier.statOverrides.firepower ?? variant.firepower ?? classNode.firepower,
                    torpedo: tier.statOverrides.torpedo ?? variant.torpedo ?? classNode.torpedo,
                    aa: tier.statOverrides.aa ?? variant.aa ?? classNode.aa,
                    armor: tier.statOverrides.armor ?? variant.armor ?? classNode.armor,
                    evasion: tier.statOverrides.evasion ?? variant.evasion ?? classNode.evasion,
                    asw: tier.statOverrides.asw ?? variant.asw ?? classNode.asw,
                    los: tier.statOverrides.los ?? variant.los ?? classNode.los,
                    luck: tier.statOverrides.luck ?? variant.luck ?? classNode.luck,
                    
                    capFirepower: tier.statOverrides.capFirepower ?? variant.capFirepower ?? classNode.capFirepower,
                    capTorpedo: tier.statOverrides.capTorpedo ?? variant.capTorpedo ?? classNode.capTorpedo,
                    capAA: tier.statOverrides.capAA ?? variant.capAA ?? classNode.capAA,
                    capArmor: tier.statOverrides.capArmor ?? variant.capArmor ?? classNode.capArmor,
                    capEvasion: tier.statOverrides.capEvasion ?? variant.capEvasion ?? classNode.capEvasion,
                    capASW: tier.statOverrides.capASW ?? variant.capASW ?? classNode.capASW,
                    capLOS: tier.statOverrides.capLOS ?? variant.capLOS ?? classNode.capLOS,
                    capLuck: tier.statOverrides.capLuck ?? variant.capLuck ?? classNode.capLuck,
                    airplaneCount: tier.statOverrides.airplaneCount ?? variant.airplaneCount ?? classNode.airplaneCount,
                    allowedEquipmentTypes: variant.allowedEquipmentTypes ?? classNode.allowedEquipmentTypes ?? []
                };

                const computedSlots = variant.defaultEquipmentSlots 
                    ?? tier.defaultEquipmentSlots 
                    ?? classNode.defaultEquipmentSlots 
                    ?? [];

                extractions.push({
                    modelRow: buildModelRow(computedName, variant.name, computedLaunchYear, finalNation, hybridData, tier.suffix),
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
    suffix?: string
): typeof shipTemplates.$inferInsert {
    // Clean strings: strip spaces, dashes, and special punctuation
    const slugName = rawName.toLowerCase().replace(/[\s-]/g, "_");
    const slugNation = nation.toLowerCase().replace(/[\s-]/g, "_");
    const cleanSuffix = suffix && suffix.trim() !== "" 
        ? suffix.trim().toLowerCase().replace(/[\s-]/g, "_") 
        : "base";

    // Example Output for Fletcher Mk2: us_fletcher_1944_mk2
    const permanentDbCode = `${slugNation}_${slugName}_${year}_${cleanSuffix}`;
    return {
        templateType: "friendly",
        code: permanentDbCode, 
        name: displayName, // Saved cleanly as "Fletcher Mk2" for the game UI
        launchYear: year,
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

    // 2. Fetch all equipment templates from the DB to instantly map string codes -> integer IDs
    const gearRows = await db.select({ id: equipmentTemplates.id, code: equipmentTemplates.code }).from(equipmentTemplates);
    const gearCodeToIdMap = new Map<string, number>(gearRows.map(r => [r.code, r.id]));

    // This array collects all slot settings to write to the database in a final bulk step
    const pendingSlotInserts: Array<{ shipTemplateId: number; slotIndex: number; defaultEquipmentTemplateId: number | null }> = [];
    
    // Tracks allowed equipment type validation records for bulk execution
    const pendingRestrictionInserts: Array<{ shipTemplateId: number; shipType: string; allowedEquipmentType: any }> = [];

    console.log(`🚀 Executing sync for ${extractions.length} generated database records...`);
    
    const dynamicUpdateSet = syncColumnsOnConflict(shipTemplates, ["id", "code"]);
    for (const item of extractions) {
        // 3. Insert or update the ship template row. 
        // We add .returning() to catch the auto-generated ID from the database!
        const [insertedShip] = await db
            .insert(shipTemplates)
            .values(item.modelRow)
            .onConflictDoUpdate({
            target: shipTemplates.code,
            set: dynamicUpdateSet
        })
            .returning({ id: shipTemplates.id, slotCount: shipTemplates.slotCount, shipType: shipTemplates.shipType });

        // 4. Generate the database rows for each slot up to the ship's absolute capacity bound
        for (let i = 0; i < insertedShip.slotCount; i++) {
            const manualAssignment = item.equipmentSlots.find(s => s.slotIndex === i);
            let mappedGearId: number | null = null;

            if (manualAssignment) {
                mappedGearId = gearCodeToIdMap.get(manualAssignment.equipmentCode) ?? null;
                if (!mappedGearId) {
                    console.warn(`⚠️  Equipment alignment mismatch: Hardware key '${manualAssignment.equipmentCode}' not found in database registry. Leaving slot ${i} empty.`);
                }
            }

            pendingSlotInserts.push({
                shipTemplateId: insertedShip.id,
                slotIndex: i,
                defaultEquipmentTemplateId: mappedGearId
            });
        }

        // Process dynamic equipment restriction configurations for this specific framework execution
        for (const tag of item.allowedEquipmentTypes) {
            pendingRestrictionInserts.push({
                shipTemplateId: insertedShip.id,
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
                target: [shipTemplateEquipmentSlots.shipTemplateId, shipTemplateEquipmentSlots.slotIndex],
                set: {
                    defaultEquipmentTemplateId: sql`EXCLUDED.default_equipment_template_id`
                }
            });
    }

    // Bulk write deployment restriction specifications to the layout framework
    if (pendingRestrictionInserts.length > 0) {
        console.log(`🔒 Mapping deployment restrictions for compiled variants...`);
        
        // Clean out historical tracking records to prevent key/relation pollution before insertion passes
        const templateIdsToClean = [...new Set(pendingRestrictionInserts.map(r => r.shipTemplateId))];
        for (const targetId of templateIdsToClean) {
            await db.delete(shipEquipmentRestrictions).where(eq(shipEquipmentRestrictions.shipTemplateId, targetId));
        }

        await db.insert(shipEquipmentRestrictions).values(pendingRestrictionInserts);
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
                
                // Parse it locally so we can merge objects/arrays easily
                return JSON.parse(fileContent);
            })
        );

        // 4. Combine the data into one single payload
        // (Assuming each JSON file is an array of ships. Adjust if they are objects!)
        const unifiedShipsData = allShipsData.flat(); 

        console.log(`[Seed] Successfully merged ${jsonFiles.length} files. Total ships to seed: ${unifiedShipsData.length}`);
        // 5. Convert back to string if your function strictly expects a raw text string, 
        // OR pass the unified object/array directly if your function can accept it.
        const stringifiedPayload = JSON.stringify(unifiedShipsData);
        await seedShipFromJSON(stringifiedPayload);
        console.log('[Seed] Ship database successfully seeded!');


    } catch (error) {
        console.error('[Seed] Failed to seed ship database:', error);
        throw error;
    }
}


// //Yaml loading seed functions
// export async function seedShipFromYAML() {
//     // 1. Build path to the yaml file
//     const filePath = path.join(__dirname, 'ships-aircraft-carrier.yaml');
//     const fileContent = fs.readFileSync(filePath, 'utf8');
    
//     // 2. Parse and apply strong type boundaries from Drizzle
//     const parsedData = YAML.parse(fileContent) as InferInsertModel<typeof shipTemplates>[];

//     console.log(`⚓ Loading ${parsedData.length} ship templates from YAML...`);

//     // 3. Batch insert using your conflict handling rules
//     await db
//         .insert(shipTemplates)
//         .values(parsedData)
//         .onConflictDoUpdate({
//             target: shipTemplates.code,
//             set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
//         });
        
//     console.log('✅ Ship templates successfully synchronized!');
// }


// /**
//  * FUTURE IMPLEMENTATION ARCHITECTURE: AUTOMATED MODULE SEEDING
//  * 
//  * WHY THIS WAS DESIGNED:
//  * To completely decoupling game data scaling from code adjustments. As the game expands 
//  * to thousands of templates (e.g., ships-cruisers.yaml, ships-battleships.yaml), this 
//  * utility dynamically loads them without needing structural code modifications.
//  * 
//  * DEPLOYMENT INSTRUCTIONS:
//  * 1. Move all ship target YAML datasets into a unified sub-directory (e.g., /data).
//  * 2. Replace the hardcoded `seedShip()` invocation inside your master `main.ts` script 
//  *    with an invocation of `futureAutoSeedAllShips()`.
//  * 3. Keep the "ships-" prefix nomenclature constraints intact for automatic detection.
//  */
// export async function futureAutoSeedAllShips() {
//   // Target folder where modular game datasets will live
//   const seedsDirectory = path.join(__dirname, 'data');

//   // Verify directory existence to prevent execution crashes
//   if (!fs.existsSync(seedsDirectory)) {
//     console.warn(`⚠️ Auto-seeder failed: Directory not found at [${seedsDirectory}]`);
//     return;
//   }

//   // 1. SCAN: Gather files matching prefix/suffix criteria
//   const files = fs.readdirSync(seedsDirectory);
//   const targetShipFiles = files.filter(
//     (file) => file.startsWith('ships-') && file.endsWith('.yaml')
//   );

//   console.log(`🔍 Auto-Seeder: Found ${targetShipFiles.length} dataset modules...`);

//   // 2. LOOP & BATCH: Process each dataset dynamically inside an isolated iteration loop
//   for (const file of targetShipFiles) {
//     const filePath = path.join(seedsDirectory, file);
//     const fileContent = fs.readFileSync(filePath, 'utf8');
    
//     // Parse individual text files cleanly into strict TypeScript shapes
//     const batchData = YAML.parse(fileContent) as InferInsertModel<typeof shipTemplates>[];

//     if (!batchData || batchData.length === 0) {
//       console.log(`⏩ Skipping empty data block in: [${file}]`);
//       continue;
//     }

//     console.log(`⚓ Streaming ${batchData.length} records into DB from file: [${file}]`);

//     // 3. UPSERT EXECUTION: Safely seed or update data fields
//     await db
//       .insert(shipTemplates)
//       .values(batchData)
//       .onConflictDoUpdate({
//         target: shipTemplates.code,
//         set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
//       });
//   }

//   console.log('✅ Automated batch processing execution sequence finalized.');
// }