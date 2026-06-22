import { ensureUser, syncColumnsOnConflict, seedUsers } from "./utils";
import {
    enemyTemplates,
    enemyTemplateEquipmentSlots,
    equipmentTemplates,

    shipTemplates,
    templateTypeEnum,
    enemyFleets,
    enemyFleetMembers,
    enemyEncounterPools,
    enemyEncounterPoolFleets,
    shipNationalityEnum,
    shipTypeEnum,
    shipSpeedEnum,
    shipRangeEnum,
    shipTemplateEquipmentSlots
} from "../schema";
import { db } from "../client"
import { eq, inArray } from "drizzle-orm"
// ==========================================
// 1. FILE TYPE: ENEMIES DATA INTERFACES
// ==========================================
import {JsonSlotAssignment} from "./seed-ship"
// export interface JsonSlotAssignment {
//     slotIndex: number;
//     equipmentCode: string;
// }

export interface JsonEnemyVariant {
    code: string; // unique identifier, e.g., "E_DD_I_CLASS_01"
    name: string;
    description: string;
    baseExpWorth?: number;
    hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
    rarity?: number;
    slotCount?: number;
    speed?: typeof shipSpeedEnum.enumValues[number];
    range?: typeof shipRangeEnum.enumValues[number];
    airplaneCount?: number;
    defaultEquipmentSlots?: JsonSlotAssignment[];
}


export interface UnifiedJsonEnemyClass {
    shipClass: string;
    shipType: typeof shipTypeEnum.enumValues[number];
    nationality: typeof shipNationalityEnum.enumValues[number];
    rarity: number;
    slotCount: number;
    speed: typeof shipSpeedEnum.enumValues[number];
    range: typeof shipRangeEnum.enumValues[number];
    airplaneCount: number;
    baseExpWorth: number;

    // Base properties block
    hp: number; firepower: number; torpedo: number; aa: number; armor: number; evasion: number; asw: number; los: number; luck: number;

    defaultEquipmentSlots?: JsonSlotAssignment[];
    variants: JsonEnemyVariant[];
}

// =========================================================================
// PIPELINE 1: ENEMY INGESTION PIPELINE (enemies.json)
// =========================================================================
export async function seedStandardEnemiesFromJSON(jsonContent: string) {
    if (!jsonContent || jsonContent.trim() === "") {
        console.warn("⚠️ Warning: Skipped an empty or whitespace-only JSON file.");
        return;
    }
    const classesList = JSON.parse(jsonContent) as UnifiedJsonEnemyClass[];
    console.log("⚓ Ingesting standard hostile variants...");

    for (const group of classesList) {
        for (const variant of group.variants) {
            const finalSlotCount = variant.slotCount ?? group.slotCount;

            await db.insert(enemyTemplates).values({
                code: variant.code,
                name: variant.name,
                description: variant.description,
                rarity: variant.rarity ?? group.rarity,
                shipType: group.shipType,
                speed: variant.speed ?? group.speed,
                range: variant.range ?? group.range,
                slotCount: finalSlotCount,
                baseExpWorth: variant.baseExpWorth ?? group.baseExpWorth,
                airplaneCount: variant.airplaneCount ?? group.airplaneCount,
                hp: variant.hp ?? group.hp,
                firepower: variant.firepower ?? group.firepower,
                torpedo: variant.torpedo ?? group.torpedo,
                aa: variant.aa ?? group.aa,
                armor: variant.armor ?? group.armor,
                evasion: variant.evasion ?? group.evasion,
                asw: variant.asw ?? group.asw,
                los: variant.los ?? group.los,
                luck: variant.luck ?? group.luck,
                playableShipTemplateCode: null // Grunts are never playable
            }).onConflictDoUpdate({
                target: enemyTemplates.code,
                set: syncColumnsOnConflict(enemyTemplates, ['code'])
            });

            // Equipment Slots Assignment
            const slots = variant.defaultEquipmentSlots ?? group.defaultEquipmentSlots ?? [];
            const slotsPayload = slots
                .filter(s => s.slotIndex < finalSlotCount)
                .map(s => ({
                    enemyTemplateCode: variant.code,
                    slotIndex: s.slotIndex,
                    equipmentTemplateCode: s.equipmentCode
                }));

            if (slotsPayload.length > 0) {
                await db.insert(enemyTemplateEquipmentSlots).values(slotsPayload).onConflictDoUpdate({
                    target: [enemyTemplateEquipmentSlots.enemyTemplateCode, enemyTemplateEquipmentSlots.slotIndex],
                    set: syncColumnsOnConflict(enemyTemplateEquipmentSlots, ['enemyTemplateCode', 'slotIndex'])
                });
            }
        }
    }
}

export interface JsonBossVariant {
    code: string; // unique identifier, e.g., "E_BOSS_NAGATO_01"
    name: string;
    description: string;
    baseExpWorth?: number;
    hp?: number; firepower?: number; torpedo?: number; aa?: number; armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
    rarity?: number;
    slotCount?: number;
    speed?: typeof shipSpeedEnum.enumValues[number];
    range?: typeof shipRangeEnum.enumValues[number];
    airplaneCount?: number;
    defaultEquipmentSlots?: JsonSlotAssignment[];
}

export interface UnifiedJsonBossClass {
    shipClass: string;
    shipType: typeof shipTypeEnum.enumValues[number];
    nationality: typeof shipNationalityEnum.enumValues[number];
    rarity: number;
    slotCount: number;
    speed: typeof shipSpeedEnum.enumValues[number];
    range: typeof shipRangeEnum.enumValues[number];
    airplaneCount: number;
    baseExpWorth: number;

    // Playable economic indicators required by friendly ShipTemplates schema
    totalFuel: number;
    totalAmmo: number;
    weight: number;

    // Boss Battle Instance Stats
    hp: number; firepower: number; torpedo: number; aa: number; armor: number; evasion: number; asw: number; los: number; luck: number;

    // Captured Player Version Balanced Stats
    playableStats: {
        slotCount: number;
        hp: number; firepower: number; torpedo: number; aa: number; armor: number; evasion: number; asw: number; los: number; luck: number;
        capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
    };

    defaultEquipmentSlots?: JsonSlotAssignment[];
    variants: JsonBossVariant[];
}

export async function seedBossEnemiesFromJSON(jsonContent: string) {
    const bossesList = JSON.parse(jsonContent) as UnifiedJsonBossClass[];
    console.log("[Seed] Ingesting high-tier boss encounter matrices and reward templates...");

    for (const group of bossesList) {
        for (const variant of group.variants) {
            const finalSlotCount = variant.slotCount ?? group.slotCount;
            const permanentPlayableCode = `${variant.code}_PLAYABLE`;

            await db.transaction(async (tx) => {
                
                // 1. Ingest Player Friendly Variant Row
                await tx.insert(shipTemplates).values({
                    templateType: 'abyssal_unit',
                    code: permanentPlayableCode,
                    name: variant.name,
                    launchYear: 2000,
                    description: `The captured variant of the boss unit ${variant.name}.`,
                    rarity: variant.rarity ?? group.rarity,
                    shipType: group.shipType,
                    speed: variant.speed ?? group.speed,
                    range: variant.range ?? group.range,
                    slotCount: group.playableStats.slotCount,
                    totalFuel: group.totalFuel,
                    totalAmmo: group.totalAmmo,
                    weight: group.weight,
                    shipClass: "Converted Abyssal",
                    nationality: "Abyssal",
                    
                    hp: group.playableStats.hp,
                    firepower: group.playableStats.firepower,
                    torpedo: group.playableStats.torpedo,
                    aa: group.playableStats.aa,
                    armor: group.playableStats.armor,
                    evasion: group.playableStats.evasion,
                    asw: group.playableStats.asw,
                    los: group.playableStats.los,
                    luck: group.playableStats.luck,

                    capFirepower: group.playableStats.capFirepower ?? group.playableStats.firepower,
                    capTorpedo: group.playableStats.capTorpedo ?? group.playableStats.torpedo,
                    capAA: group.playableStats.capAA ?? group.playableStats.aa,
                    capArmor: group.playableStats.capArmor ?? group.playableStats.armor,
                    capEvasion: group.playableStats.capEvasion ?? group.playableStats.evasion,
                    capASW: group.playableStats.capASW ?? group.playableStats.asw,
                    capLOS: group.playableStats.capLOS ?? group.playableStats.los,
                    capLuck: group.playableStats.capLuck ?? group.playableStats.luck,
                }).onConflictDoUpdate({
                    target: [shipTemplates.code],
                    set: syncColumnsOnConflict(shipTemplates, ['code'])
                });

                // 2. Ingest Combat Instance Row
                await tx.insert(enemyTemplates).values({
                    code: variant.code,
                    name: variant.name,
                    description: variant.description,
                    rarity: variant.rarity ?? group.rarity,
                    shipType: group.shipType,
                    speed: variant.speed ?? group.speed,
                    range: variant.range ?? group.range,
                    slotCount: finalSlotCount,
                    baseExpWorth: variant.baseExpWorth ?? group.baseExpWorth,
                    airplaneCount: variant.airplaneCount ?? group.airplaneCount,
                    playableShipTemplateCode: permanentPlayableCode,
                    
                    hp: variant.hp ?? group.hp,
                    firepower: variant.firepower ?? group.firepower,
                    torpedo: variant.torpedo ?? group.torpedo,
                    aa: variant.aa ?? group.aa,
                    armor: variant.armor ?? group.armor,
                    evasion: variant.evasion ?? group.evasion,
                    asw: variant.asw ?? group.asw,
                    los: variant.los ?? group.los,
                    luck: variant.luck ?? group.luck,
                }).onConflictDoUpdate({
                    target: enemyTemplates.code,
                    set: syncColumnsOnConflict(enemyTemplates, ['code'])
                });

                // 3. Equipment Slots Assignment (Now handled safely inside the transaction)
                const slots = variant.defaultEquipmentSlots ?? group.defaultEquipmentSlots ?? [];
                
                if (slots.length > 0) {
                    // Hostile Version Loadout (Bounded by finalSlotCount)
                    const enemySlotsPayload = slots
                        .filter(s => s.slotIndex < finalSlotCount)
                        .map(s => ({
                            enemyTemplateCode: variant.code,
                            slotIndex: s.slotIndex,
                            equipmentTemplateCode: s.equipmentCode
                        }));

                    if (enemySlotsPayload.length > 0) {
                        await tx.insert(enemyTemplateEquipmentSlots).values(enemySlotsPayload).onConflictDoUpdate({
                            target: [enemyTemplateEquipmentSlots.enemyTemplateCode, enemyTemplateEquipmentSlots.slotIndex],
                            set: syncColumnsOnConflict(enemyTemplateEquipmentSlots, ['enemyTemplateCode', 'slotIndex'])
                        });
                    }

                    // Playable Version Loadout (Bounded by player version's specific slotCount)
                    const playableSlotLimit = group.playableStats.slotCount;
                    const playableSlotsPayload = slots
                        .filter(s => s.slotIndex < playableSlotLimit)
                        .map(s => ({
                            shipTemplateCode: permanentPlayableCode, // Links to player template string
                            slotIndex: s.slotIndex,
                            equipmentTemplateCode: s.equipmentCode
                        }));

                    if (playableSlotsPayload.length > 0) {
                        await tx.insert(shipTemplateEquipmentSlots).values(playableSlotsPayload).onConflictDoUpdate({
                            target: [shipTemplateEquipmentSlots.shipTemplateCode, shipTemplateEquipmentSlots.slotIndex],
                            set: syncColumnsOnConflict(shipTemplateEquipmentSlots, ['shipTemplateCode', 'slotIndex'])
                        });
                    }
                }
            });
        }
    }
}

// ==========================================
// 2. FILE TYPE: ENEMY FLEETS INTERFACES
// ==========================================
export interface JsonFleetMember {
    slotIndex: number;
    enemyTemplateCode: string;
}

export interface JsonEnemyFleet {
    code: string; // e.g., "World-1-1-A"
    name: string; // e.g., "Abyssal Vanguard Destroyer Division 1"
    members: JsonFleetMember[];
}

// =========================================================================
// PIPELINE 2: FLEET FORMATION PIPELINE (enemy_fleets.json)
// =========================================================================
export async function seedEnemyFleetsFromJSON(jsonContent: string) {
    const fleets = JSON.parse(jsonContent) as JsonEnemyFleet[];

    console.log("⚔️  Assembling combat division structures...");

    for (const fleet of fleets) {
        const [insertedFleet] = await db.insert(enemyFleets)
            .values({
                code: fleet.code,
                name: fleet.name,
            })
            .onConflictDoUpdate({
                target: enemyFleets.code,
                set: syncColumnsOnConflict(enemyFleets, ['code'])
            })
            .returning();

        // Build fleet configuration payload dynamically from JSON declaration
        const fleetCompositionPayload = fleet.members.map((member) => ({
            enemyFleetCode: insertedFleet.code, 
            enemyTemplateCode: member.enemyTemplateCode, 
            slotIndex: member.slotIndex, 
        }));

        if (fleetCompositionPayload.length > 0) {
            // Batch insert fleet composition lanes into the join table
            await db.insert(enemyFleetMembers)
                .values(fleetCompositionPayload)
                .onConflictDoUpdate({
                    target: [
                        enemyFleetMembers.enemyFleetCode,
                        enemyFleetMembers.slotIndex
                    ],
                    set: syncColumnsOnConflict(enemyFleetMembers, ['enemyFleetCode', 'slotIndex'])
                });
        }
    }
    console.log("✅ Battle fleets successfully assembled!");
}

// ==========================================
// 3. FILE TYPE: WORLD NODES INTERFACES
// ==========================================
export interface JsonEncounterFleetWeight {
    enemyFleetCode: string;
    weight: number;
}

export interface JsonEnemyEncounterPool {
    poolName: string; // Master identifier, e.g., "World 1-1 Boss Encounter Pool"
    fleets: JsonEncounterFleetWeight[];
}

// =========================================================================
// PIPELINE 3: STAGE MAP POOL TABLES PIPELINE (world_nodes.json)
// =========================================================================
export async function seedHostileEncountersFromJSON(jsonContent: string) {
    let pools: JsonEnemyEncounterPool[];
    
    try {
        pools = JSON.parse(jsonContent);
    } catch (parseError: any) {
        console.error("❌ JSON Parse Failed entirely:", parseError.message);
        throw parseError;
    }
    
    //const pools = JSON.parse(jsonContent) as JsonEnemyEncounterPool[];

    console.log("🗺️  Mapping stage node variations and encounter tables...");

    for (const pool of pools) {
        // 1. Create or synchronize the encounter pool master record cleanly
        
        await db.insert(enemyEncounterPools)
            .values({
                name: pool.poolName,
            })
            .onConflictDoNothing()
        
        // 2. Map structural array from JSON elements
        const poolFleetsPayload = pool.fleets.map((f) => ({
            poolName: pool.poolName,
            enemyFleetCode: f.enemyFleetCode, 
            weight: f.weight, 
        }));

        if (poolFleetsPayload.length > 0) {
            await db.insert(enemyEncounterPoolFleets)
                .values(poolFleetsPayload)
                .onConflictDoUpdate({
                    target: [
                        enemyEncounterPoolFleets.poolName,
                        enemyEncounterPoolFleets.enemyFleetCode
                    ],
                    set: syncColumnsOnConflict(enemyEncounterPoolFleets, [])
                });
        }
    }
    console.log("✅ World encounter pools successfully wired!");
}

import path from 'path';
import fs from 'fs/promises';

export async function seedEnemiesDatabase() {
    try {
        const envPath = process.env.ENEMY_DATA_PATH; // Points directly to your 'assets/enemies' folder

        if (!envPath) {
            throw new Error('Missing required environment variable: ENEMY_DATA_PATH.');
        }

        const enemiesFolder = path.resolve(envPath);
        const fleetsFolder  = path.join(enemiesFolder, 'fleets');
        const worldFolder   = path.join(enemiesFolder, 'world');

        console.log(`[Seed] Initialization: Processing self-contained enemy assets from: ${enemiesFolder}`);

        // ==========================================
        // STEP 1: Ingest Enemies & Capturable Bosses
        // ==========================================
        // Read top-level contents and filter for files only (ignoring folders like 'fleets' and 'world')
        const dirEntries = await fs.readdir(enemiesFolder, { withFileTypes: true });
        const enemyFiles = dirEntries
            .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
            .map(entry => entry.name);
        
        const bossFileName = 'enemy-capturable-boss.json';
        const hasBossFile = enemyFiles.includes(bossFileName);
        const gruntFiles = enemyFiles.filter(file => file !== bossFileName);

        // A. Seed standard grunts dynamically from your shipType-split JSONs
        console.log(`[Seed] Dynamic Ingestion: Processing ${gruntFiles.length} standard enemy archetype files...`);
        for (const file of gruntFiles) {
            const fileContent = await fs.readFile(path.join(enemiesFolder, file), 'utf8');
            await seedStandardEnemiesFromJSON(fileContent);
        }

        // B. Seed the isolated boss templates
        if (hasBossFile) {
            console.log(`[Seed] Isolated Ingestion: Processing ${bossFileName}...`);
            const bossContent = await fs.readFile(path.join(enemiesFolder, bossFileName), 'utf8');
            await seedBossEnemiesFromJSON(bossContent);
        } else {
            console.warn(`[Seed] Notice: ${bossFileName} not found in root enemies folder.`);
        }

        // ==========================================
        // STEP 2: Ingest Fleet Compositions
        // ==========================================
        try {
            const fleetFiles = (await fs.readdir(fleetsFolder)).filter(file => file.endsWith('.json'));
            console.log(`[Seed] Assembling combat divisions from ${fleetFiles.length} fleet files...`);
            
            for (const file of fleetFiles) {
                const fleetContent = await fs.readFile(path.join(fleetsFolder, file), 'utf8');
                await seedEnemyFleetsFromJSON(fleetContent);
            }
        } catch {
            console.warn(`[Seed] Notice: Subfolder 'fleets/' missing or unreadable inside enemy directory.`);
        }

        // ==========================================
        // STEP 3: Ingest World Encounter Pools
        // ==========================================
        try {
            const encounterPath = path.join(worldFolder, 'world-node-encounters.json');
            console.log(`[Seed] Structuring world node encounter weight indexes from: world/world-node-encounters.json`);
            
            const encounterContent = await fs.readFile(encounterPath, 'utf8');
            await seedHostileEncountersFromJSON(encounterContent);
        } catch {
            console.warn(`[Seed] Notice: Subfolder file 'world/world-node-encounter.json' missing or unreadable.`);
        }

        console.log('\n---------------------------------------------');
        console.log('[Seed] Game asset database sync cycle complete!');
        console.log('---------------------------------------------\n');

    } catch (error) {
        console.error('\n[Seed] Critical fault encountered during directory ingestion sync loop:', error);
        throw error;
    }
}