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
    enemyEncounterPoolFleets
} from "../schema";
import { db } from "../client"
import { eq, inArray } from "drizzle-orm"




export async function seedEnemyTemplates() {
    await db.insert(enemyTemplates).values([
        {
            code: "DD_CLASS_01",
            name: "Destroyer",
            description: "Basic destroyer template",
            rarity: 2,
            shipType: "destroyer",

            firepower: 12,
            torpedo: 24,
            aa: 10,
            armor: 9,
            hp: 15,
            evasion: 18,
            asw: 20,
            los: 7,
            luck: 10,
            airplaneCount: 0,
            speed: "fast",
            range: "short",
            baseExpWorth: 20,
            slotCount: 2,
        },
        {
            code: "DD_CLASS_02",
            name: "Destroyer",
            description: "Basic destroyer template",
            rarity: 2,
            shipType: "destroyer",

            firepower: 15,
            torpedo: 26,
            aa: 12,
            armor: 10,
            hp: 15,
            evasion: 18,
            asw: 20,
            los: 7,
            luck: 10,
            airplaneCount: 0,
            speed: "fast",
            range: "short",
            baseExpWorth: 22,
            slotCount: 2,
        },
    ]).onConflictDoUpdate({
        target: enemyTemplates.code,
        set: syncColumnsOnConflict(enemyTemplates, ['code', 'id']),
    });
}

export async function seedEnemyTemplateEquipmentSlots() {

    // 1. Fetch all enemy templates at once instead of individual micro-queries
    const activeEnemies = await db.query.enemyTemplates.findMany({
        columns: {
            id: true,
            slotCount: true,
            code: true
        }
    });

    if (!activeEnemies || activeEnemies.length === 0) {
        throw new Error("Seed ship templates missing for slot seed baseline");
    }
    const basicWeapon = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_aby_127mm_single")
    });

    if (!basicWeapon) {
        throw new Error("Ensure equipmentTemplates are seeded before running enemy slot seeds!");
    }
    // 2. Programmatically map through each enemy and generate slots up to its slotCount limit
    const dynamicSlotsPayload = activeEnemies.flatMap((enemy) => {
        // Generate an array containing indices from 0 up to (slotCount - 1)
        return Array.from({ length: enemy.slotCount }, (_, index) => ({
            enemyTemplateId: enemy.id,
            slotIndex: index,
            equipmentTemplateId: basicWeapon.id, //This is the equipment.
        }));
    });

    // 3. Batch insert all generated rows in a single clean query
    await db.insert(enemyTemplateEquipmentSlots)
        .values(dynamicSlotsPayload)
        .onConflictDoUpdate({
            target: [
                enemyTemplateEquipmentSlots.enemyTemplateId,
                enemyTemplateEquipmentSlots.slotIndex
            ],
            set: syncColumnsOnConflict(enemyTemplateEquipmentSlots, ['enemyTemplateId', 'slotIndex']),
        });
}


export async function seedEnemyFleets() {
    const [insertedFleet] = await db.insert(enemyFleets)
        .values({
            id: 1,
            name: "Abyssal Vanguard Destroyer Division 1",
        })
        .onConflictDoUpdate({
            target: enemyFleets.id,
            set: syncColumnsOnConflict(enemyFleets, ['id'])
        })
        .returning();


    // 2. Safely grab your two seeded destroyer template rows by their unique codes
    const templates = await db.query.enemyTemplates.findMany({
        where: inArray(enemyTemplates.code, ["DD_CLASS_01", "DD_CLASS_02"]),
    });

    // Find the specific instances from our database array scan
    const dd01 = templates.find((t) => t.code === "DD_CLASS_01");
    const dd02 = templates.find((t) => t.code === "DD_CLASS_02");
    if (!dd01 || !dd02) {
        throw new Error("Cannot seed fleet: Destroyer templates DD_CLASS_01 or DD_CLASS_02 are missing from DB.");
    }
    // 3. Build your fleet configuration payload dynamically mapping your 2 templates into slots 0 and 1
    const fleetCompositionPayload = [
        {
            enemyFleetId: insertedFleet.id, // Links cleanly to ID 1
            enemyTemplateId: dd01.id,       // Real database ID for DD_CLASS_01
            slotIndex: 0,                   // First member position
        },
        {
            enemyFleetId: insertedFleet.id, // Links cleanly to ID 1
            enemyTemplateId: dd02.id,       // Real database ID for DD_CLASS_02
            slotIndex: 1,                   // Second member position
        },
    ];
    // 4. Batch insert your fleet composition lanes into the join table
    await db.insert(enemyFleetMembers)
        .values(fleetCompositionPayload)
        // If it already exists, do nothing to prevent unique index slot crashes
        .onConflictDoUpdate({
            target: [
            enemyFleetMembers.enemyFleetId,
            enemyFleetMembers.slotIndex
        ],
            set: syncColumnsOnConflict(enemyFleetMembers, ['id', 'enemyFleetId'])
        })


}

export async function seedHostileEncounters() {
    // 1. Create the encounter pool master record
    const [bossPool] = await db.insert(enemyEncounterPools)
        .values({
            id: 1,
            name: "World 1-1 Boss Encounter Pool",
        })
        .onConflictDoUpdate({
            target: enemyEncounterPools.id,
            set: syncColumnsOnConflict(enemyEncounterPools, ['id'])
        })
        .returning();

    // 2. Link your seeded enemy fleet (ID: 1) to this variation pool
    await db.insert(enemyEncounterPoolFleets)
        .values({
            poolId: bossPool.id,
            enemyFleetId: 1, // Your seeded fleet containing your two destroyers
            weight: 100,     // 100% chance to roll this composition variant
        })
        .onConflictDoUpdate({
            target: [
            enemyEncounterPoolFleets.poolId,
            enemyEncounterPoolFleets.enemyFleetId
        ],
            set: syncColumnsOnConflict(enemyEncounterPoolFleets, ['id', 'poolId'])
        });
}

interface CapturableBossInput {
    code: string; // e.g., 'E_BOSS_NAGATO_01'
    name: string;
    description: string;
    rarity: number;
    shipType: any; // Use your actual ShipType enum type
    speed: any;
    range: any;

    // Stats for the wild enemy variant
    enemyStats: {
        hp: number;
        firepower: number;
        torpedo: number;
        aa: number;
        armor: number;
        evasion: number;
        asw: number;
        los: number;
        luck: number;
        baseExpWorth: number;
        slotCount?: number;
    };

    // Stats for when the player captures it and adds it to their roster
    playableStats: {
        hp: number;
        firepower: number;
        torpedo: number;
        aa: number;
        armor: number;
        evasion: number;
        asw: number;
        los: number;
        luck: number;
        slotCount?: number;
    };
}

export async function seedCapturableBoss(data: CapturableBossInput) {
    return await db.transaction(async (tx) => {
        // 1. First, insert into ship_templates (The playable reward version)
        const [playableShip] = await tx.insert(shipTemplates).values({
            templateType: 'abyssal_unit', // Marks it as a captured boss in the ship templates catalog
            code: `${data.code}_PLAYABLE`, // Unique code variant for the roster catalog
            name: data.name,
            description: data.description,
            rarity: data.rarity,
            shipType: data.shipType,
            speed: data.speed,
            range: data.range,
            slotCount: data.playableStats.slotCount ?? 3,

            // Map balanced player stats
            hp: data.playableStats.hp,
            firepower: data.playableStats.firepower,
            torpedo: data.playableStats.torpedo,
            aa: data.playableStats.aa,
            armor: data.playableStats.armor,
            evasion: data.playableStats.evasion,
            asw: data.playableStats.asw,
            los: data.playableStats.los,
            luck: data.playableStats.luck,

            // Player-specific fields can be left to defaults or nulls depending on constraints
            shipClass: "Converted Abyssal",
            nationality: 'Abyssal',
        }).onConflictDoUpdate({
            target: [shipTemplates.code], // Targeting the unique code index
            set: syncColumnsOnConflict(shipTemplates, ['id', 'code', 'createdAt'])
        })
        .returning();

        // 2. Second, insert into enemy_templates, linking to the ID we just generated
        const [enemyUnit] = await tx.insert(enemyTemplates).values({
            code: data.code, // The raw monster code used by enemy fleets
            name: data.name,
            description: data.description,
            rarity: data.rarity,
            shipType: data.shipType,
            speed: data.speed,
            range: data.range,
            slotCount: data.enemyStats.slotCount ?? 4,

            // Link back to the playable template record
            playableShipTemplateId: playableShip.id,

            // Map raw, heavy combat encounter stats
            hp: data.enemyStats.hp,
            firepower: data.enemyStats.firepower,
            torpedo: data.enemyStats.torpedo,
            aa: data.enemyStats.aa,
            armor: data.enemyStats.armor,
            evasion: data.enemyStats.evasion,
            asw: data.enemyStats.asw,
            los: data.enemyStats.los,
            luck: data.enemyStats.luck,
            baseExpWorth: data.enemyStats.baseExpWorth,
        }).onConflictDoUpdate({
            target: [enemyTemplates.code], // Target enemy code index
            set: syncColumnsOnConflict(enemyTemplates, ['id', 'code', 'playableShipTemplateId', 'createdAt'])
        })
        .returning();

        return { playableShip, enemyUnit };
    });
}