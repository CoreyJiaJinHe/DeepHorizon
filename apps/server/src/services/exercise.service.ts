import {
    equipmentRecipes,
    equipmentTemplates,
    playerDiscoveredEquipment,
    playerEquipment,
    playerExerciseBoard
} from '../db/schema';
import { eq, max, and, sql, lt } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client

import fs from 'fs/promises';
import path from 'path';

import { PlayerDiscoveryService } from '../utils/player-discovery.utils';
import { PlayerProgressionService } from '../utils/player-progression.utils';
import { ResourceService } from './resource.service'
import { EQUIPMENT_TAG, EquipmentTag, FlattenedEquipmentSlot, Nationality, PlayerRosterEntry, allResourceTypes as ResourceType, SHIP_TYPE, ShipTemplateData, ShipType } from '@deephorizon/shared'


export interface NPCUnit extends PlayerRosterEntry {
    // name: string;
    // nationality: Nationality;
    // shipType: ShipType;
    // launchYear: number;
    // speed: string;
    // range: string;
    // rarity: number;
    // slotCount: number;
    // currentHP: number;
    // currentMaxHP: number;
    // currentFirepower: number;
    // currentTorpedo: number;
    // currentAA: number;
    // currentArmor: number;
    // currentEvasion: number;
    // currentASW: number;
    // currentLOS: number;
    // currentLuck: number;

    // currentEquipment: FlattenedEquipmentSlot[];

    // capFirepower: number;
    // capTorpedo: number;
    // capAA: number;
    // capArmor: number;
    // capEvasion: number;
    // capASW: number;
    // capLOS: number;
    // capLuck: number;
    // allowedEquipmentTypes?: string[];
}



export interface EnemyFleetSnapshot {
    isNpc: boolean;
    displayName: string;
    exerciseFleetTemplateCode?: string;
    units: NPCUnit[] | Array<{
        unitTemplateCode: string;
        unitLevel: number;
        equipmentCodes: string[];
    }>;
}

export interface ExerciseBoardDisplaySlot {
    slotIndex: number; // 0 to 4
    isDefeated: boolean;
    opponentName: string;
    opponentLevel: number;
    resultRank: string;
    isNpc: boolean;
}

export interface ExerciseBoardResponse {
    nextResetAt: string; // ISO 8601 UTC timestamp
    slots: ExerciseBoardDisplaySlot[];
}

export interface ExerciseSlotAssignment {
    slotIndex: number;
    targetUserId: number | null;
    templateCode: string | null;
    npcUnitIds: string[] | null; // Pre-rolled unit IDs stored to lock the NPC fleet for 12 hours
}

export interface NpcFleetCompositionTemplate {
    description?: string;
    /**
     * Strongly-typed hull compositions using valid ShipType entries.
     */
    shipTypes: readonly ShipType[];
}

export const NPC_FLEET_COMPOSITION_TEMPLATES = {
    npc_standard_tier1: {
        description: "Standard Escort Fleet",
        shipTypes: ["light_cruiser", "destroyer", "destroyer", "destroyer"],
    },
    npc_carrier_group_tier1: {
        description: "Carrier Strike Group",
        shipTypes: ["aircraft_carrier", "battleship", "light_cruiser", "destroyer", "destroyer"],
    },
    npc_boss_tier1: {
        description: "Heavy Battleship Line",
        shipTypes: [
            "battleship",
            "battlecruiser",
            "heavy_cruiser",
            "light_cruiser",
            "destroyer",
            "destroyer",
        ],
    },
} as const satisfies Record<string, NpcFleetCompositionTemplate>;


export type NpcFleetTemplateCode = keyof typeof NPC_FLEET_COMPOSITION_TEMPLATES;

export interface NpcEquipmentLoadoutTemplate {
    description?: string;
    /**
     * Ordered equipment tags representing slot assignments for a ship.
     * Must strictly contain valid EquipmentTag entries.
     */
    equipmentTags: readonly EquipmentTag[];
}

export const NPC_EQUIPMENT_LOADOUT_TEMPLATES = {
    dd_standard: {
        description: "Standard Destroyer Surface Combat Loadout",
        equipmentTags: ["main_gun_small", "torpedo", "radar"],
    },
    dd_anti_sub: {
        description: "Anti-Submarine Escort Loadout",
        equipmentTags: ["main_gun_small", "anti_sub", "anti_sub"],
    },
    cl_standard: {
        description: "Standard Light Cruiser Loadout",
        equipmentTags: ["main_gun_medium", "torpedo", "radar", "aa_gun"],
    },
    ca_heavy: {
        description: "Heavy Cruiser Surface Firepower Loadout",
        equipmentTags: ["main_gun_medium", "main_gun_medium", "torpedo", "radar"],
    },
    bb_standard: {
        description: "Capital Battleship Main Battery Line",
        equipmentTags: ["main_gun_large", "main_gun_large", "secondary_gun_medium", "radar"],
    },
    cv_strike: {
        description: "Standard Fleet Carrier Air Wing",
        equipmentTags: ["fighter", "dive_bomber", "torpedo_bomber", "recon"],
    },
} as const satisfies Record<string, NpcEquipmentLoadoutTemplate>;

export type NpcEquipmentLoadoutTemplateCode = keyof typeof NPC_EQUIPMENT_LOADOUT_TEMPLATES;


export class ExercisePVPService {
    constructor(
        private readonly progressionService: PlayerProgressionService, // Inject progression service
    ) { }


    /**
     * Snaps any timestamp to the start of its 12-hour UTC window (00:00:00.000 or 12:00:00.000 UTC).
     */
    public getCurrentPvpWindowStart(now = new Date()): Date {
        const windowStart = new Date(now);
        const utcHours = windowStart.getUTCHours();
        windowStart.setUTCHours(utcHours < 12 ? 0 : 12, 0, 0, 0);
        return windowStart;
    }

    /**
     * Calculates the exact UTC timestamp for the next cycle reset.
     */
    public getNextPvpWindowStart(now = new Date()): Date {
        const nextWindow = this.getCurrentPvpWindowStart(now);
        nextWindow.setUTCHours(nextWindow.getUTCHours() + 12);
        return nextWindow;
    }

    /**
     * Generates 5 distinct slot assignments for a user cycle:
     * 1. Query candidate real players. Settings: Close to Account Level, Utterly Random, NPC.
     * 2. Assign real player with X probability per slot if pool is non-empty.
     * 3. Assign NPC template with Y probability (or when candidate pool exhausts).
     * 4. Roll and attach unit template codes into `units.unitTemplateCode and equipmentCodes` at creation time to prevent menu exit reroll exploits.
     */
    public async generateCycleAssignments(userId: number, playerLevel: number): Promise<ExerciseSlotAssignment[]> {
        throw new Error("Not implemented");




        return await db.transaction(async (tx) => {



        })



    }

    /**
     * 
     * @param playerLevel
     * Handles the actual rolling. NPC Templates should pull from all existing Templates. 
     * We must be careful about Levels to ensure that Remodelled Ships are not chosen while being underleveled.
     * Example: Target Level is 15. Shikinami Kai Ni should not be chosen because Remodel threshold is at Level 50.
     */
    public async generateNPCFleet(playerLevel: number) {

    }


    public getFleetTemplate(code: NpcFleetTemplateCode) {
        const template = NPC_FLEET_COMPOSITION_TEMPLATES[code];
        return {
            exerciseFleetTemplateCode: code,
            ...template,
        };
    }

    private async loadNpcFleetTemplatesFromJson(
    ): Promise<Record<string, NpcFleetCompositionTemplate>> {
        const filePath = process.env.EXERCISE_FLEET_DATA_PATH
        if (!filePath) {
            throw new Error('[Configuration Failure] EXERCISE_FLEET_DATA_PATH environment variable is missing.');
        }

        const rawData = await fs.readFile(filePath, "utf-8");
        const parsed = JSON.parse(rawData) as Record<string, NpcFleetCompositionTemplate>;

        const validShipTypes = new Set<string>(SHIP_TYPE);

        for (const [templateCode, template] of Object.entries(parsed)) {
            if (!template || typeof template !== "object" || !Array.isArray(template.shipTypes)) {
                throw new Error(`Invalid template structure at key "${templateCode}" in ${filePath}`);
            }

            for (const shipType of template.shipTypes) {
                if (!validShipTypes.has(shipType)) {
                    throw new Error(
                        `Invalid shipType "${shipType}" in template "${templateCode}" inside ${filePath}`
                    );
                }
            }
        }

        return parsed;
    }

    /**
 * Returns a complete loadout template with the key injected as `exerciseEquipmentTemplateCode`.
 */
    private getEquipmentLoadoutTemplate(code: NpcEquipmentLoadoutTemplateCode) {
        const template = NPC_EQUIPMENT_LOADOUT_TEMPLATES[code];
        return {
            exerciseEquipmentTemplateCode: code,
            ...template,
        };
    }
    /**
 * Loads NPC equipment loadout templates from a JSON file and validates
 * that every equipmentTag entry strictly matches the defined EQUIPMENT_TAG array at runtime.
 */
    private async loadNpcEquipmentTemplatesFromJson(): Promise<Record<string, NpcEquipmentLoadoutTemplate>> {
        const filePath = process.env.EXERCISE_FLEET_DATA_PATH
        if (!filePath) {
            throw new Error('[Configuration Failure] EXERCISE_FLEET_DATA_PATH environment variable is missing.');
        }

        const rawData = await fs.readFile(filePath, "utf-8");
        const parsed = JSON.parse(rawData) as Record<string, NpcEquipmentLoadoutTemplate>;

        const validEquipmentTags = new Set<string>(EQUIPMENT_TAG);

        for (const [key, template] of Object.entries(parsed)) {
            if (!Array.isArray(template.equipmentTags)) {
                throw new Error(
                    `Invalid template structure at key "${key}" in ${filePath}: missing "equipmentTags" array`
                );
            }

            for (const tag of template.equipmentTags) {
                if (!validEquipmentTags.has(tag)) {
                    throw new Error(
                        `Invalid equipmentTag "${tag}" in template "${key}" inside ${filePath}`
                    );
                }
            }
        }

        return parsed;
    }


    /**
 * Resolves a real player defender fleet at battle start:
 * 1. Fetch user level and username.
 * 2. Query roster_entries assigned to `is_defense_fleet = true` (bypassing active repair dock locks).
 * 3. Fallback: If `is_defense_fleet` is empty, delegate directly to resolveNpcEnemyFleetSnapshot using standard escort template.
 * 4. Compute live stats and return immutable EnemyFleetSnapshot.
 */
    public async resolvePlayerEnemyFleetSnapshot(
        targetUserId: number,
        fallbackLevel: number
    ): Promise<EnemyFleetSnapshot> {
        throw new Error("Not implemented");
    }

    /**
     * Resolves an NPC defender fleet:
     * 1. Read base stats for template IDs present in frozen `npcUnitIds`.
     * 2. Scale stats relative to `targetLevel`.
     * 3. Return EnemyFleetSnapshot marked with `isNpc: true`.
     */
    public async resolveNpcEnemyFleetSnapshot(
        templateCode: string,
        npcUnitIds: string[],
        targetLevel: number
    ): Promise<EnemyFleetSnapshot> {
        throw new Error("Not implemented");
    }



    /**
         * GET /api/pvp/board
         * 1. Query 5 slots for `userId` from `player_pvp_board`.
         * 2. If board is empty OR slot[0].refreshedAt < getCurrentPvpWindowStart():
         *    - Trigger generateCycleAssignments(userId, playerLevel).
         *    - UPSERT all 5 slots (ON CONFLICT (user_id, slot_index) DO UPDATE) to guarantee permanent 5-row footprint.
         *    - Reset `isDefeated = false` and set `refreshedAt = now`.
         * 3. Map slot records to user/NPC display names and return ExerciseBoardResponse with nextResetAt.
         */
    public async getBoard(userId: number): Promise<ExerciseBoardResponse> {
        throw new Error("Not implemented");
    }

    /**
     * POST /api/pvp/battle/start
     * 1. Query target slot (userId, slotIndex).
     * 2. Validate row exists, refreshedAt >= getCurrentPvpWindowStart(), and isDefeated === false.
     * 3. If targetUserId exists: call resolvePlayerEnemyFleetSnapshot(targetUserId, playerLevel).
     *    Else: call resolveNpcEnemyFleetSnapshot(templateCode, npcUnitIds, playerLevel).
     * 4. Atomic UPDATE set `isDefeated = true` where `isDefeated = false` (prevents double-click race condition).
     * 5. Return frozen EnemyFleetSnapshot payload to combat engine.
     */
    public async startBattle(userId: number, slotIndex: number): Promise<EnemyFleetSnapshot> {
        throw new Error("Not implemented");
    }
}
