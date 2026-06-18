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




// export async function seedEnemyTemplates() {
//     await db.insert(enemyTemplates).values([
//         {
//             code: "DD_CLASS_01",
//             name: "Destroyer",
//             description: "Basic destroyer template",
//             rarity: 2,
//             shipType: "destroyer",

//             firepower: 12,
//             torpedo: 24,
//             aa: 10,
//             armor: 9,
//             hp: 15,
//             evasion: 18,
//             asw: 20,
//             los: 7,
//             luck: 10,
//             airplaneCount: 0,
//             speed: "fast",
//             range: "short",
//             baseExpWorth: 20,
//             slotCount: 2,
//         },
//         {
//             code: "DD_CLASS_02",
//             name: "Destroyer",
//             description: "Basic destroyer template",
//             rarity: 2,
//             shipType: "destroyer",

//             firepower: 15,
//             torpedo: 26,
//             aa: 12,
//             armor: 10,
//             hp: 15,
//             evasion: 18,
//             asw: 20,
//             los: 7,
//             luck: 10,
//             airplaneCount: 0,
//             speed: "fast",
//             range: "short",
//             baseExpWorth: 22,
//             slotCount: 2,
//         },
//     ]).onConflictDoUpdate({
//         target: enemyTemplates.code,
//         set: syncColumnsOnConflict(enemyTemplates, ['code']),
//     });
// }

// export async function seedEnemyTemplateEquipmentSlots() {

//     // 1. Fetch all enemy templates at once instead of indivcodeual micro-queries
//     const activeEnemies = await db.query.enemyTemplates.findMany({
//         columns: {
//             code: true,
//             slotCount: true,
//         }
//     });

//     if (!activeEnemies || activeEnemies.length === 0) {
//         throw new Error("Seed ship templates missing for slot seed baseline");
//     }
//     const basicWeapon = await db.query.equipmentTemplates.findFirst({
//         where: eq(equipmentTemplates.code, "wpn_aby_127mm_single")
//     });

//     if (!basicWeapon) {
//         throw new Error("Ensure equipmentTemplates are seeded before running enemy slot seeds!");
//     }
//     // 2. Programmatically map through each enemy and generate slots up to its slotCount limit
//     const dynamicSlotsPayload = activeEnemies.flatMap((enemy) => {
//         // Generate an array containing indices from 0 up to (slotCount - 1)
//         return Array.from({ length: enemy.slotCount }, (_, index) => ({
//             enemyTemplateCode: enemy.code,
//             slotIndex: index,
//             equipmentTemplateCode: basicWeapon.code, //This is the equipment.
//         }));
//     });

//     // 3. Batch insert all generated rows in a single clean query
//     await db.insert(enemyTemplateEquipmentSlots)
//         .values(dynamicSlotsPayload)
//         .onConflictDoUpdate({
//             target: [
//                 enemyTemplateEquipmentSlots.enemyTemplateCode,
//                 enemyTemplateEquipmentSlots.slotIndex
//             ],
//             set: syncColumnsOnConflict(enemyTemplateEquipmentSlots, ['enemyTemplateCode', 'slotIndex']),
//         });
// }


// export async function seedEnemyFleets() {
//     const [insertedFleet] = await db.insert(enemyFleets)
//         .values({
//             code: "World-1-1-A",
//             name: "Abyssal Vanguard Destroyer Division 1",
//         })
//         .onConflictDoUpdate({
//             target: enemyFleets.code,
//             set: syncColumnsOnConflict(enemyFleets, ['code'])
//         })
//         .returning();


//     // 2. Safely grab your two seeded destroyer template rows by their unique codes
//     const templates = await db.query.enemyTemplates.findMany({
//         where: inArray(enemyTemplates.code, ["DD_CLASS_01", "DD_CLASS_02"]),
//     });

//     // Find the specific instances from our database array scan
//     const dd01 = templates.find((t) => t.code === "DD_CLASS_01");
//     const dd02 = templates.find((t) => t.code === "DD_CLASS_02");
//     if (!dd01 || !dd02) {
//         throw new Error("Cannot seed fleet: Destroyer templates DD_CLASS_01 or DD_CLASS_02 are missing from DB.");
//     }
//     // 3. Build your fleet configuration payload dynamically mapping your 2 templates into slots 0 and 1
//     const fleetCompositionPayload = [
//         {
//             enemyFleetCode: insertedFleet.code, // Links cleanly to ID 1
//             enemyTemplateCode: dd01.code,       // Real database ID for DD_CLASS_01
//             slotIndex: 0,                   // First member position
//         },
//         {
//             enemyFleetCode: insertedFleet.code, // Links cleanly to ID 1
//             enemyTemplateCode: dd02.code,       // Real database ID for DD_CLASS_02
//             slotIndex: 1,                   // Second member position
//         },
//     ];
//     // 4. Batch insert your fleet composition lanes into the join table
//     await db.insert(enemyFleetMembers)
//         .values(fleetCompositionPayload)
//         // If it already exists, do nothing to prevent unique index slot crashes
//         .onConflictDoUpdate({
//             target: [
//             enemyFleetMembers.enemyFleetCode,
//             enemyFleetMembers.slotIndex
//         ],
//             set: syncColumnsOnConflict(enemyFleetMembers, ['enemyFleetCode', 'slotIndex'])
//         })
// }

// export async function seedHostileEncounters() {
//     // 1. Create the encounter pool master record
//     const [bossPool] = await db.insert(enemyEncounterPools)
//         .values({
//             name: "World 1-1 Boss Encounter Pool",
//         })
//         .onConflictDoUpdate({
//             target: enemyEncounterPools.name,
//             set: syncColumnsOnConflict(enemyEncounterPools, ['name'])
//         })
//         .returning();

//     // 2. Link your seeded enemy fleet (ID: 1) to this variation pool
//     await db.insert(enemyEncounterPoolFleets)
//         .values({
//             poolName: bossPool.name,
//             enemyFleetCode: "World-1-1-A", // Your seeded fleet containing your two destroyers
//             weight: 100,     // 100% chance to roll this composition variant
//         })
//         .onConflictDoUpdate({
//             target: [
//             enemyEncounterPoolFleets.poolName,
//             enemyEncounterPoolFleets.enemyFleetCode
//         ],
//             set: syncColumnsOnConflict(enemyEncounterPoolFleets, ['enemyFleetCode', 'poolName'])
//         });
// }


// interface CapturableBossInput {
//     code: string; // e.g., 'E_BOSS_NAGATO_01'
//     name: string;
//     description: string;
//     rarity: number;
//     shipType: any; // Use your actual ShipType enum type
//     speed: any;
//     range: any;

//     // Stats for the wild enemy variant
//     enemyStats: {
//         hp: number;
//         firepower: number;
//         torpedo: number;
//         aa: number;
//         armor: number;
//         evasion: number;
//         asw: number;
//         los: number;
//         luck: number;
//         baseExpWorth: number;
//         slotCount?: number;
//     };

//     // Stats for when the player captures it and adds it to their roster
//     playableStats: {
//         hp: number;
//         firepower: number;
//         torpedo: number;
//         aa: number;
//         armor: number;
//         evasion: number;
//         asw: number;
//         los: number;
//         luck: number;
//         slotCount?: number;
//     };
// }

// export async function seedCapturableBoss(data: CapturableBossInput) {
//     return await db.transaction(async (tx) => {
//         // 1. First, insert into ship_templates (The playable reward version)
//         const [playableShip] = await tx.insert(shipTemplates).values({
//             templateType: 'abyssal_unit', // Marks it as a captured boss in the ship templates catalog
//             code: `${data.code}_PLAYABLE`, // Unique code variant for the roster catalog
//             name: data.name,
//             description: data.description,
//             rarity: data.rarity,
//             shipType: data.shipType,
//             speed: data.speed,
//             range: data.range,
//             slotCount: data.playableStats.slotCount ?? 3,

//             // Map balanced player stats
//             hp: data.playableStats.hp,
//             firepower: data.playableStats.firepower,
//             torpedo: data.playableStats.torpedo,
//             aa: data.playableStats.aa,
//             armor: data.playableStats.armor,
//             evasion: data.playableStats.evasion,
//             asw: data.playableStats.asw,
//             los: data.playableStats.los,
//             luck: data.playableStats.luck,

//             // Player-specific fields can be left to defaults or nulls depending on constraints
//             shipClass: "Converted Abyssal",
//             nationality: 'Abyssal',
//         }).onConflictDoUpdate({
//             target: [shipTemplates.code], // Targeting the unique code index
//             set: syncColumnsOnConflict(shipTemplates, ['code', 'code', 'createdAt'])
//         })
//         .returning();

//         // 2. Second, insert into enemy_templates, linking to the ID we just generated
//         const [enemyUnit] = await tx.insert(enemyTemplates).values({
//             code: data.code, // The raw monster code used by enemy fleets
//             name: data.name,
//             description: data.description,
//             rarity: data.rarity,
//             shipType: data.shipType,
//             speed: data.speed,
//             range: data.range,
//             slotCount: data.enemyStats.slotCount ?? 4,

//             // Link back to the playable template record
//             playableShipTemplateCode: playableShip.code,

//             // Map raw, heavy combat encounter stats
//             hp: data.enemyStats.hp,
//             firepower: data.enemyStats.firepower,
//             torpedo: data.enemyStats.torpedo,
//             aa: data.enemyStats.aa,
//             armor: data.enemyStats.armor,
//             evasion: data.enemyStats.evasion,
//             asw: data.enemyStats.asw,
//             los: data.enemyStats.los,
//             luck: data.enemyStats.luck,
//             baseExpWorth: data.enemyStats.baseExpWorth,
//         }).onConflictDoUpdate({
//             target: [enemyTemplates.code], // Target enemy code index
//             set: syncColumnsOnConflict(enemyTemplates, ['code', 'playableShipTemplateCode', 'createdAt'])
//         })
//         .returning();

//         return { playableShip, enemyUnit };
//     });
// }

// ==========================================
// 1. FILE TYPE: ENEMIES DATA INTERFACES
// ==========================================
export interface JsonSlotAssignment {
    slotIndex: number;
    equipmentCode: string;
}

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
                    launchYear: 0,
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
    const pools = JSON.parse(jsonContent) as JsonEnemyEncounterPool[];

    console.log("🗺️  Mapping stage node variations and encounter tables...");

    for (const pool of pools) {
        // 1. Create or synchronize the encounter pool master record
        const [bossPool] = await db.insert(enemyEncounterPools)
            .values({
                name: pool.poolName,
            })
            .onConflictDoUpdate({
                target: enemyEncounterPools.name,
                set: syncColumnsOnConflict(enemyEncounterPools, ['name'])
            })
            .returning();

        // 2. Map structural array from JSON elements
        const poolFleetsPayload = pool.fleets.map((f) => ({
            poolName: bossPool.name,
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
                    set: syncColumnsOnConflict(enemyEncounterPoolFleets, ['poolName', 'enemyFleetCode'])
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
            const encounterPath = path.join(worldFolder, 'world-node-encounter.json');
            console.log(`[Seed] Structuring world node encounter weight indexes from: world/world-node-encounter.json`);
            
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