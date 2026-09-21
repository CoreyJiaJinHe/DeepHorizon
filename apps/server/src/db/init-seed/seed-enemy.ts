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
    nationalityEnum,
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
import { UnifiedJsonEnemyClass } from "@deephorizon/shared"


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

            await db.transaction(async (tx) => {
                // 1. Upsert the main enemy template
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
                    hp: variant.hp ?? group.hp,
                    firepower: variant.firepower ?? group.firepower,
                    torpedo: variant.torpedo ?? group.torpedo,
                    aa: variant.aa ?? group.aa,
                    armor: variant.armor ?? group.armor,
                    evasion: variant.evasion ?? group.evasion,
                    asw: variant.asw ?? group.asw,
                    los: variant.los ?? group.los,
                    luck: variant.luck ?? group.luck,
                    playableShipTemplateCode: null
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

                // 2. Clear out stale equipment slots inside the atomic transaction
                await tx.delete(enemyTemplateEquipmentSlots)
                    .where(eq(enemyTemplateEquipmentSlots.enemyTemplateCode, variant.code));

                // 3. Re-insert the fresh payload
                if (slotsPayload.length > 0) {
                    await tx.insert(enemyTemplateEquipmentSlots).values(slotsPayload);
                }
            });
        }
    }
}

export interface UnifiedJsonBossClass extends UnifiedJsonEnemyClass {
    // Captured Player Version Balanced Stats
    playableStats: {
        slotCount: number;
        hp: number; firepower: number; torpedo: number; aa: number; armor: number; evasion: number; asw: number; los: number; luck: number;
        capFirepower?: number; capTorpedo?: number; capAA?: number; capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
    };
}

//TODO: Rewrite this.
//Plan, move the playable flag into Variants.
//Have the json format be like this:
// Base Class
//      Variants
//          Playable Stats
// This will generate 3 enemies, and 1 playable depending on the flag

/**
 * Ingests a JSON string representing hierarchical enemy class/variant definitions
 * and seeds both hostile enemy instances and their captured playable counterparts
 * into the database within an atomic transaction per variant.
 *
 * @param jsonContent - Raw JSON string parsing into UnifiedJsonEnemyClass[].
 *
 * @returns Writes rows directly to four tables:
 *  1. `shipTemplates` - Player-obtainable converted Abyssal units (Key: `{variant.code}_PLAYABLE`).
 *  2. `enemyTemplates` - Hostile combat encounters (Key: `variant.code`).
 *  3. `enemyTemplateEquipmentSlots` - Default equipment loadouts for hostile encounters.
 *  4. `shipTemplateEquipmentSlots` - Default equipment loadouts for captured playable units.
 */
export async function seedBossEnemiesFromJSON(jsonContent: string) {
    const enemyList = JSON.parse(jsonContent) as UnifiedJsonEnemyClass[];
    console.log("[Seed] Ingesting enemy encounter matrices and reward templates...");

    for (const group of enemyList) {
        for (const variant of group.variants) {
            // -----------------------------------------------------------------
            // STEP 1: RESOLVE STAT INHERITANCE & PLAYABILITY
            // Fallback hierarchy: Variant Override -> Root Group Base -> Default
            // -----------------------------------------------------------------

            // Slot count defaults to parent group if variant doesn't override it
            const finalSlotCount = variant.slotCount ?? group.slotCount;

            // Playability determination: Explicit false disables playability;
            // otherwise, inherits variant or parent group playable stats.
            const playableStats = variant.isPlayable === false
                ? undefined
                : (variant.playableStats ?? group.playableStats);

            const isPlayable = Boolean(playableStats);

            // Playable units are indexed in `shipTemplates` using the `_PLAYABLE` suffix convention
            const permanentPlayableCode = isPlayable ? `${variant.code}_PLAYABLE` : null;

            // Resolve operational resource metrics
            const fuel = variant.totalFuel ?? group.totalFuel ?? 0;
            const ammo = variant.totalAmmo ?? group.totalAmmo ?? 0;
            const weight = variant.weight ?? group.weight ?? 0;

            await db.transaction(async (tx) => {
                // -----------------------------------------------------------------
                // STEP 2: INGEST PLAYABLE UNIT TEMPLATE (`shipTemplates`)
                // Creates a user-usable ship unit if this variant is playable.
                // -----------------------------------------------------------------
                if (isPlayable && playableStats && permanentPlayableCode) {
                    await tx.insert(shipTemplates).values({
                        templateType: 'abyssal_unit',
                        code: permanentPlayableCode,
                        name: variant.name,
                        originalShipCode: permanentPlayableCode,
                        launchYear: 2000,
                        description: `The captured variant of ${variant.name}.`,
                        rarity: variant.rarity ?? group.rarity,
                        shipType: group.shipType,
                        speed: variant.speed ?? group.speed,
                        range: variant.range ?? group.range,
                        slotCount: playableStats.slotCount,
                        totalFuel: fuel,
                        totalAmmo: ammo,
                        weight: weight,
                        shipClass: "Converted Abyssal",
                        nationality: "Abyssal",

                        // Playable base combat stats
                        hp: playableStats.hp,
                        firepower: playableStats.firepower,
                        torpedo: playableStats.torpedo,
                        aa: playableStats.aa,
                        armor: playableStats.armor,
                        evasion: playableStats.evasion,
                        asw: playableStats.asw,
                        los: playableStats.los,
                        luck: playableStats.luck,
                        // Cap stats fallback to base stats if explicit caps aren't provided
                        capFirepower: playableStats.capFirepower ?? playableStats.firepower,
                        capTorpedo: playableStats.capTorpedo ?? playableStats.torpedo,
                        capAA: playableStats.capAA ?? playableStats.aa,
                        capArmor: playableStats.capArmor ?? playableStats.armor,
                        capEvasion: playableStats.capEvasion ?? playableStats.evasion,
                        capASW: playableStats.capASW ?? playableStats.asw,
                        capLOS: playableStats.capLOS ?? playableStats.los,
                        capLuck: playableStats.capLuck ?? playableStats.luck,
                    }).onConflictDoUpdate({
                        target: [shipTemplates.code],
                        set: syncColumnsOnConflict(shipTemplates, ['code'])
                    });
                }

                // -----------------------------------------------------------------
                // STEP 3: INGEST HOSTILE COMBAT TEMPLATE (`enemyTemplates`)
                // Creates the opponent encounter entity for combat nodes.
                // Links to `permanentPlayableCode` if a playable counterpart exists.
                // -----------------------------------------------------------------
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
                    playableShipTemplateCode: permanentPlayableCode, // Foreign key link to `shipTemplates` (or null)

                    // Combat stat fallbacks: Variant level -> Root group level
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

                // -----------------------------------------------------------------
                // STEP 4: SEED EQUIPMENT HARDPOINT SLOTS
                // Maps equipment assignments bounded by each template's slot limit.
                // -----------------------------------------------------------------
                const slots = variant.defaultEquipmentSlots ?? group.defaultEquipmentSlots ?? [];

                if (slots.length > 0) {
                    // A. Hostile Equipment Loadout (Bounded by `finalSlotCount`)
                    const enemySlotsPayload = slots
                        .filter(s => s.slotIndex < finalSlotCount)
                        .map(s => ({
                            enemyTemplateCode: variant.code,
                            slotIndex: s.slotIndex,
                            equipmentTemplateCode: s.equipmentCode
                        }));

                    if (enemySlotsPayload.length > 0) {
                        await tx.delete(enemyTemplateEquipmentSlots)
                            .where(eq(enemyTemplateEquipmentSlots.enemyTemplateCode, variant.code));

                        await tx.insert(enemyTemplateEquipmentSlots).values(enemySlotsPayload).onConflictDoUpdate({
                            target: [enemyTemplateEquipmentSlots.enemyTemplateCode, enemyTemplateEquipmentSlots.slotIndex],
                            set: syncColumnsOnConflict(enemyTemplateEquipmentSlots, ['enemyTemplateCode', 'slotIndex'])
                        });
                    }


                    // B. Playable Equipment Loadout (Bounded by `playableStats.slotCount`)
                    if (isPlayable && playableStats && permanentPlayableCode) {
                        const playableSlotLimit = playableStats.slotCount;
                        const playableSlotsPayload = slots
                            .filter(s => s.slotIndex < playableSlotLimit)
                            .map(s => ({
                                shipTemplateCode: permanentPlayableCode,
                                slotIndex: s.slotIndex,
                                equipmentTemplateCode: s.equipmentCode
                            }));

                        if (playableSlotsPayload.length > 0) {
                            await tx.delete(shipTemplateEquipmentSlots)
                                .where(eq(shipTemplateEquipmentSlots.shipTemplateCode, permanentPlayableCode));

                            await tx.insert(shipTemplateEquipmentSlots).values(playableSlotsPayload).onConflictDoUpdate({
                                target: [shipTemplateEquipmentSlots.shipTemplateCode, shipTemplateEquipmentSlots.slotIndex],
                                set: syncColumnsOnConflict(shipTemplateEquipmentSlots, ['shipTemplateCode', 'slotIndex'])
                            });
                        }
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
        const fleetsFolder = path.join(enemiesFolder, 'fleets');
        const worldFolder = path.join(enemiesFolder, 'world');

        console.log(`[Seed] Initialization: Processing self-contained enemy assets from: ${enemiesFolder}`);

        // ==========================================
        // STEP 1: Ingest Enemies & Capturable Bosses
        // ==========================================
        // Read top-level contents and filter for files only (ignoring folders like 'fleets' and 'world')
        const dirEntries = await fs.readdir(enemiesFolder, { withFileTypes: true });
        const enemyFiles = dirEntries
            .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
            .map(entry => entry.name);

        const bossFileName = 'enemy-boss.json';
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