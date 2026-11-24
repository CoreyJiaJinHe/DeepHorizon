import {
    classEvolutionRules,
    equipmentRecipes,
    equipmentTemplates,
    fleetMembers,
    fleets,
    playerDiscoveredEquipment,
    playerEquipment,
    playerExerciseBoard,
    playerProfiles,
    shipTemplates,
    templateEvolutionRules,
    users
} from '../db/schema';
import { eq, max, and, sql, lt, inArray, between, asc, isNull, ilike, not } from 'drizzle-orm';
import { db } from '../db/client';

import fs from 'fs/promises';
import path from 'path';

import { PlayerDiscoveryService } from '../utils/player-discovery.utils';
import { PlayerProgressionService } from '../utils/player-progression.utils';
import { ResourceService } from './resource.service'
import { EQUIPMENT_TAG, EquipmentTag, ExerciseBoardDisplaySlot, ExerciseSettingTypes, ExerciseUnit, ExerciseBoardResponse, FlattenedEquipmentSlot, Nationality, PlayerRosterEntry, allResourceTypes as ResourceType, SHIP_TYPE, ShipTemplateData, ShipType, TECH_ERA_THRESHOLD_YEARS } from '@deephorizon/shared'


//I've decided. I should create a separate interface instead of extending PlayerRosterEntry. 
// Enemy ship interfaces at run time do NOT need all that data.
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
    
    //currentAircraftCount: number;
    // currentEquipment: FlattenedEquipmentSlot[];
    //imageUrl?: string;

}



export interface EnemyFleetSnapshot {
    isNpc: boolean;
    displayName: string;
    targetUserId?: number;
    targetUserLevel?: number;
    exerciseFleetTemplateCode?: string;
    units: NPCUnit[] | ExerciseUnit[]; //This isn't supposed to be ExerciseUnit.
}


export interface ExerciseSlotAssignment {
    slotIndex: number;
    targetUserId: number | null;
    exerciseFleetTemplateCode: string | null;
    units: ExerciseUnit[] | null;
}

export interface NpcFleetCompositionTemplate {
    description?: string;
    /**
     * Strongly-typed hull compositions using valid ShipType entries.
     */
    shipTypes: readonly ShipType[];
}

export const NPC_FLEET_COMPOSITION_TEMPLATES = {
    npc_ironclad_tier1: {
        description: "Ironclad Fleet",
        shipTypes: ["ironclad", "ironclad", "ironclad"]
    },
    npc_ironclad_tier2: {
        description: "Ironclad Fleet",
        shipTypes: ["ironclad", "ironclad", "ironclad","ironclad", "ironclad", "ironclad"]
    },
    // npc_standard_tier1: {
    //     description: "Standard Escort Fleet",
    //     shipTypes: ["light_cruiser", "destroyer", "destroyer", "destroyer"],
    // },
    // npc_carrier_group_tier1: {
    //     description: "Carrier Strike Group",
    //     shipTypes: ["aircraft_carrier", "battleship", "light_cruiser", "destroyer", "destroyer"],
    // },
    // npc_boss_tier1: {
    //     description: "Heavy Battleship Line",
    //     shipTypes: [
    //         "battleship",
    //         "battlecruiser",
    //         "heavy_cruiser",
    //         "light_cruiser",
    //         "destroyer",
    //         "destroyer",
    //     ],
    // },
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
    ironclad: {
        ic_weak: {
            description: "Weak Ironclad Surface Combat Loadout",
            equipmentTags: ["main_gun_small", "main_gun_small"]
        }
    },
    destroyer: {
        dd_weak: {
            description: "Weak Destroyer Surface Combat Loadout",
            equipmentTags: ["main_gun_small", "torpedo", "radar"],
        },
        dd_standard: {
            description: "Standard Destroyer Surface Combat Loadout",
            equipmentTags: ["main_gun_small", "torpedo", "radar"],
        },
        dd_anti_sub: {
            description: "Anti-Submarine Escort Loadout",
            equipmentTags: ["main_gun_small", "anti_sub", "anti_sub"],
        },
    },
    light_cruiser: {
        cl_standard: {
            description: "Standard Light Cruiser Loadout",
            equipmentTags: ["main_gun_medium", "torpedo", "radar", "aa_gun"],
        },
    },
    heavy_cruiser: {
        ca_heavy: {
            description: "Heavy Cruiser Surface Firepower Loadout",
            equipmentTags: ["main_gun_medium", "main_gun_medium", "torpedo", "radar"],
        },
    },
    battleship: {
        bb_standard: {
            description: "Capital Battleship Main Battery Line",
            equipmentTags: ["main_gun_large", "main_gun_large", "secondary_gun_medium", "radar"],
        },
    },
    aircraft_carrier: {
        cv_strike: {
            description: "Standard Fleet Carrier Air Wing",
            equipmentTags: ["fighter", "dive_bomber", "torpedo_bomber", "recon"],
        },
    },
} as const satisfies Partial<Record<ShipType, Record<string, NpcEquipmentLoadoutTemplate>>>;

/**
 * Union of all valid loadout keys across all ship types (e.g., "dd_weak" | "dd_standard" | ...)
 */
export type NpcEquipmentLoadoutTemplateCode = keyof {
    [K in keyof typeof NPC_EQUIPMENT_LOADOUT_TEMPLATES]: keyof typeof NPC_EQUIPMENT_LOADOUT_TEMPLATES[K];
}[keyof typeof NPC_EQUIPMENT_LOADOUT_TEMPLATES];


export class ExercisePVPService {
    constructor(
        private readonly progressionService: PlayerProgressionService, // Inject progression service
    ) { }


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
    public async generateCycleAssignments(userId: number, playerLevel: number, tx?: any): Promise<ExerciseSlotAssignment[]> {
        const client = tx ?? db;

        return await client.transaction(async (trx: any) => {
            const playerProfile = await trx.query.playerProfiles.findFirst({
                where: eq(
                    playerProfiles.userId, userId
                ),
            })

            const exerciseSetting = playerProfile?.exerciseSetting ?? "AI_only_balanced";

            console.log("Exercise Setting", exerciseSetting)
            // "human_challenging",    //Within 1-20 levels of player account
            // "human_random",         //Any available player-fleet
            // "balanced",             //Balanced 10-20 levels within player account, with 2-3 human-ai fleets
            // "AI_only_balanced",     //Randomly generated AI fleets only within 10-20 levels.
            // "AI_only_random"        //Randomly generated AI fleets with levels random.
            const TOTAL_SLOTS = 5;
            let slotAssignments: ExerciseSlotAssignment[] = [];
            // 1. Get a random offset between 10 and 20 (inclusive)
            const offset = Math.floor(Math.random() * (20 - 10 + 1)) + 10;

            // 2. Decide randomly to make it positive or negative
            const multiplier = Math.random() < 0.5 ? -1 : 1;

            // 3. Calculate the final level
            const bracketedLevel = Math.max(playerLevel + (offset * multiplier), 1);
            switch (exerciseSetting) {

                //TODO: Figure out what to do if there aren't enough HUMAN players. This is only an issue when we have less than 5 players.
                case "human_challenging": {
                    // Try to find human opponents within the 10-20 level bracket
                    const humanOpponents = await this.selectHumanOpponentFleets(userId, playerLevel, "challenging", TOTAL_SLOTS, trx);

                    // Map human opponents to sequential slot indices, falling back to AI if human count is short
                    slotAssignments = humanOpponents.map((h, i) => ({ slotIndex: i, ...h }));

                    if (slotAssignments.length < TOTAL_SLOTS) {
                        const remainingIndices = Array.from(
                            { length: TOTAL_SLOTS - slotAssignments.length },
                            (_, i) => slotAssignments.length + i
                        );
                        slotAssignments.push(
                            ...(await this.generateNPCFleets(remainingIndices, bracketedLevel, trx))
                        );
                    }
                    break;
                }

                case "human_random": {
                    // // Find any active human fleets without level constraints
                    const humanOpponents = await this.selectHumanOpponentFleets(userId, playerLevel, "random", TOTAL_SLOTS, trx);
                    slotAssignments = humanOpponents.map((h, i) => ({ slotIndex: i, ...h }));

                    if (slotAssignments.length < TOTAL_SLOTS) {
                        const remainingIndices = Array.from(
                            { length: TOTAL_SLOTS - slotAssignments.length },
                            (_, i) => slotAssignments.length + i
                        );
                        slotAssignments.push(
                            ...(await this.generateNPCFleets(remainingIndices, playerLevel, trx))
                        );
                    }
                    break;
                }

                case "balanced": {
                    // Split quota: e.g., 3 human opponents (challenging bracket) + 2 AI opponents
                    const humanCount = 3;
                    const aiCount = TOTAL_SLOTS - humanCount;

                    const humanOpponents = await this.selectHumanOpponentFleets(userId, playerLevel, "challenging", humanCount, trx);
                    const humanAssignments = humanOpponents.map((h, i) => ({ slotIndex: i, ...h }));

                    console.log("HumanAssignments", humanAssignments)

                    const aiIndices = Array.from({ length: aiCount }, (_, i) => humanCount + i);
                    const aiAssignments = await this.generateNPCFleets(aiIndices, bracketedLevel, trx);
                    slotAssignments = [...humanAssignments, ...aiAssignments];
                    break;
                }

                case "AI_only_balanced": {
                    // Exclusively generate AI fleets within the challenging level bracket
                    const allIndices = Array.from({ length: TOTAL_SLOTS }, (_, i) => i);
                    slotAssignments = await this.generateNPCFleets(allIndices, bracketedLevel, trx);
                    break;
                }

                case "AI_only_random": {
                    // Exclusively generate AI fleets with fully randomized levels (e.g., between level 1 and 100)
                    const rawFleets = await Promise.all(
                        Array.from({ length: TOTAL_SLOTS }, () => {
                            const randomLevel = Math.floor(Math.random() * 100) + 1;
                            return this.generateNPCFleet(randomLevel, trx);
                        })
                    );

                    slotAssignments = rawFleets.map((fleet, index) => ({
                        slotIndex: index,
                        targetUserId: null,
                        exerciseFleetTemplateCode: fleet.exerciseFleetTemplateCode,
                        units: fleet.units,
                    }));
                    break;
                }

                default:
                    // Safe default fallback
                    const allIndices = Array.from({ length: TOTAL_SLOTS }, (_, i) => i);
                    slotAssignments = await this.generateNPCFleets(allIndices, playerLevel, trx);
                    break;
            }
            // --- PERSISTENCE STEP ---
            // Clear existing board records for this user
            await trx.delete(playerExerciseBoard).where(eq(playerExerciseBoard.userId, userId));

            // Insert newly generated slots into player_exercise_board
            for (const slot of slotAssignments) {
                await trx.insert(playerExerciseBoard).values({
                    userId,
                    slotIndex: slot.slotIndex,
                    targetUserId: slot.targetUserId,
                    npcFleetPayload: slot.targetUserId === null ? {
                        exerciseFleetTemplateCode: slot.exerciseFleetTemplateCode!,
                        units: slot.units!,
                    } : null,
                    isDefeated: false,
                    refreshedAt: new Date(),
                });
            }

            return slotAssignments;
        });
    }

    public async retrieveShipTemplates(shipType: string, level: number, tx?: any) {
        const client = tx ?? db;

        // 1. Subquery to identify valid template codes meeting the shipType and level/evolution criteria
        const validCodesSubquery = client
            .select({ code: shipTemplates.code })
            .from(shipTemplates)
            .leftJoin(
                templateEvolutionRules,
                eq(templateEvolutionRules.toTemplateCode, shipTemplates.code)
            )
            .leftJoin(
                classEvolutionRules,
                and(
                    eq(classEvolutionRules.shipClass, shipTemplates.shipClass),
                    eq(classEvolutionRules.toTier, shipTemplates.tier)
                )
            )
            .where(
                and(
                    eq(shipTemplates.shipType, shipType as any),
                    not(ilike(shipTemplates.name, '%test%')),
                    not(ilike(shipTemplates.code, '%test%')),
                    sql`COALESCE(${templateEvolutionRules.requiredShipLevel}, ${classEvolutionRules.requiredShipLevel}, 1) <= ${level}`
                )
            );

        // 2. Fetch templates using the relational API, automatically nesting equipmentSlots via defined relations
        const availableTemplates = await client.query.shipTemplates.findMany({
            where: and(
                inArray(shipTemplates.code, validCodesSubquery),
                not(ilike(shipTemplates.name, '%test%')),
                not(ilike(shipTemplates.code, '%test%'))
            ),
            with: {
                equipmentSlots: {
                    orderBy: (slots: { slotIndex: any; }, { asc }: any) => [asc(slots.slotIndex)],
                },
            },
        });

        return availableTemplates;
    }

    public async retrieveEquipmentTemplates(equipmentTags: string[], serviceYear: number, tx?: any) {
        const client = tx ?? db;
        //console.log("equipmentTags", equipmentTags)

        const validServiceYear = Number.isNaN(serviceYear) ? 1900 : serviceYear; // Fallback safeguard
        const templates = await client
            .select()
            .from(equipmentTemplates)
            .where(
                and(
                    inArray(equipmentTemplates.type, equipmentTags as any),
                    between(
                        equipmentTemplates.serviceYear,
                        validServiceYear - TECH_ERA_THRESHOLD_YEARS,
                        validServiceYear + TECH_ERA_THRESHOLD_YEARS
                    )
                )
            );

        return templates;
    }

    public async generateEquipmentSet(shipTemplate: any, equipmentTemplates: any[]) {
        // 1. Retrieve available loadouts for this ship type
        //TODO: I AM REALIZING THIS MAY BE DUPLICATED. 
        // THE PROCESS IS AS FOLLOWS:
        // SELECT SHIP_TEMPLATE, GRAB LOADOUT TEMPLATE, RETRIEVE EQUIPMENT_TEMPLATES BASED ON LOADOUT TEMPLATE TAGS, THEN CALL GENERATEEQUIPMENTSET WHICH DOES THE SAME THING
        const availableLoadouts = this.getEquipmentLoadoutsForShipType(shipTemplate.shipType);
        console.log("AvailableLoadouts", availableLoadouts)
        if (availableLoadouts.length === 0) {
            return shipTemplate.equipmentSlots ?? [];
        }

        // 2. Randomly select one of the valid loadout configurations
        const selectedLoadout = availableLoadouts[Math.floor(Math.random() * availableLoadouts.length)];
        const requiredTags = selectedLoadout.equipmentTags;

        // Explicitly type the Map so TypeScript knows the values have a `type` property
        const equipmentMap = new Map<string, any>(
            equipmentTemplates.map((eq: any) => [eq.code, eq])
        );

        const finalEquipmentSet: Array<{ slotIndex: number; equipmentTemplateCode: string | null }> = [];

        // 3. Respect the ship template's physical slot capacity limit (fallback to tag length if unset)
        const maxSlots = shipTemplate.slotCount ?? requiredTags.length;

        // 4. Iterate slot-by-slot up to the ship's maximum capacity
        for (let i = 0; i < maxSlots; i++) {
            // If the loadout defines a requirement for this slot index, use it. Otherwise, null.
            const requiredTag = i < requiredTags.length ? requiredTags[i] : null;

            const existingSlot = shipTemplate.equipmentSlots?.find((s: any) => s.slotIndex === i);
            const existingCode = existingSlot?.defaultEquipmentTemplateCode;
            const existingEquipment = existingCode ? equipmentMap.get(existingCode) : undefined;

            if (requiredTag) {
                // Check if existing equipment matches the required loadout tag for this specific slot index
                if (existingEquipment && existingEquipment.type === requiredTag) {
                    finalEquipmentSet.push({
                        slotIndex: i,
                        equipmentTemplateCode: existingCode,
                    });
                } else {
                    // Overwrite: Find matching candidates from the provided equipment pool
                    const candidates = equipmentTemplates.filter((eq: any) => eq.type === requiredTag);

                    if (candidates.length > 0) {
                        // Prefer equipment with the same nationality as the ship template
                        const nationalityMatches = candidates.filter(
                            (eq: any) => eq.nationality === shipTemplate.nationality
                        );

                        // Fallback to any matching tag if no same-nationality equipment exists
                        const pool = nationalityMatches.length > 0 ? nationalityMatches : candidates;
                        const randomCandidate = pool[Math.floor(Math.random() * pool.length)];

                        finalEquipmentSet.push({
                            slotIndex: i,
                            equipmentTemplateCode: randomCandidate.code,
                        });
                    } else {
                        finalEquipmentSet.push({
                            slotIndex: i,
                            equipmentTemplateCode: existingCode ?? null,
                        });
                    }
                }
            } else {
                // Ship has more slots than the loadout specifies; preserve existing equipment or leave empty
                finalEquipmentSet.push({
                    slotIndex: i,
                    equipmentTemplateCode: existingCode ?? null,
                });
            }
        }

        return finalEquipmentSet;
    }
    public async generateNPCFleets(slotIndices: number[], targetLevel: number, tx: any): Promise<ExerciseSlotAssignment[]> {
        const rawFleets = await Promise.all(
            slotIndices.map(() => this.generateNPCFleet(targetLevel, tx))
        );
        console.log(rawFleets)
        return rawFleets.map((fleet, index) => ({
            slotIndex: slotIndices[index],
            targetUserId: null,
            exerciseFleetTemplateCode: fleet.exerciseFleetTemplateCode,
            units: fleet.units,
        }));
    }

    /**
     * 
     * @param targetLevel which is actually playerLevel
     * @param tx which is the transaction
     * Handles the actual rolling. NPC Templates should pull from all existing Templates. 
     * @returns {exerciseTemplateFleetCode, units[]}
     * We must be careful about Levels to ensure that Remodelled Ships are not chosen while being underleveled.
     * Example: Target Level is 15. Shikinami Kai Ni should not be chosen because Remodel threshold is at Level 50.
     */
    public async generateNPCFleet(targetLevel: number, tx: any) {
        // 1. Pick a random fleet composition template code from NPC fleet templates
        const compositionKeys = Object.keys(NPC_FLEET_COMPOSITION_TEMPLATES) as Array<
            keyof typeof NPC_FLEET_COMPOSITION_TEMPLATES
        >;
        const randomCompCode = compositionKeys[Math.floor(Math.random() * compositionKeys.length)];
        const compositionTemplate = NPC_FLEET_COMPOSITION_TEMPLATES[randomCompCode];
        console.log("compositionTemplate", compositionTemplate)
        const units: Array<{
            unitTemplateCode: string;
            unitLevel: number;
            equipmentCodes: string[];
            unitName: string;
        }> = [];
        console.log(compositionTemplate.shipTypes)
        const selectedOriginalShipCodes = new Set<string>();
        // 2. Iterate through each ship type defined in the fleet composition
        for (const shipType of compositionTemplate.shipTypes) {
            // Retrieve valid ship templates matching the hull type and target level
            const possibleShipTemplates = await this.retrieveShipTemplates(shipType, targetLevel, tx);

            console.log(`[retrieveShipTemplates] shipType=${shipType}, level=${targetLevel} -> Found ${possibleShipTemplates.length} templates:`, possibleShipTemplates.map((t: { code: any; }) => t.code));

            if (possibleShipTemplates.length === 0) continue;

            // Filter out templates whose originalShipCode is already present in this fleet
            const uniqueTemplates = possibleShipTemplates.filter(
                (t: any) => !t.originalShipCode || !selectedOriginalShipCodes.has(t.originalShipCode)
            );

            // Fallback to the full pool if unique templates run out for this slot type
            const candidatePool = uniqueTemplates.length > 0 ? uniqueTemplates : possibleShipTemplates;

            // Select a random matching ship template from the filtered pool
            const shipTemplate = candidatePool[Math.floor(Math.random() * candidatePool.length)];
            //console.log("ShipTemplate", shipTemplate);

            // Track this ship's original code so it won't be picked again in this fleet
            if (shipTemplate.originalShipCode) {
                selectedOriginalShipCodes.add(shipTemplate.originalShipCode);
            }

            // 3. Retrieve equipment pool constrained by allowed tags and era threshold
            const allowedTags = this.getEquipmentLoadoutsForShipType(shipType).flatMap((l) => l.equipmentTags);
            //console.log("Allowed Tags", allowedTags);

            const uniqueTags = Array.from(new Set(allowedTags));
            //console.log("UniqueTags", uniqueTags);

            const equipmentPool = await this.retrieveEquipmentTemplates(uniqueTags, shipTemplate.launchYear, tx);
            //console.log("equipmentPool", equipmentPool);
            // 4. Generate the equipment set using the slot-matching and nationality preference logic
            const equippedSlots = await this.generateEquipmentSet(shipTemplate, equipmentPool);

            // Extract equipment template codes into a flat string array
            const equipmentCodes = equippedSlots
                .map((slot: any) => slot.equipmentTemplateCode)
                .filter((code: string | null): code is string => code !== null);

            units.push({
                unitTemplateCode: shipTemplate.code,
                unitLevel: targetLevel,
                equipmentCodes,
                unitName: shipTemplate.name
            });
        }

        return {
            exerciseFleetTemplateCode: randomCompCode,
            units,
        };
    }

    /**
     * Selects random human opponent accounts for the exercise board, 
     * applying level bracket constraints internally when specified.
     */
    public async selectHumanOpponentFleets(
        currentUserId: number,
        playerLevel: number,
        levelConstraint: "challenging" | "random",
        limit: number,
        tx?: any
    ): Promise<Array<{ targetUserId: number; exerciseFleetTemplateCode: null; units: null }>> {
        const client = tx ?? db;

        // Build dynamic conditions based on the constraint
        const conditions = [
            sql`${playerProfiles.userId} != ${currentUserId}` // Never match the player against themselves
        ];

        if (levelConstraint === "challenging") {
            const minLevel = Math.max(1, playerLevel - 20);
            const maxLevel = playerLevel + 20;
            conditions.push(sql`${playerProfiles.level} BETWEEN ${minLevel} AND ${maxLevel}`);
        }

        // Query database for random eligible human opponents using PostgreSQL RANDOM()
        const selectedUsers = await client
            .select({ userId: playerProfiles.userId })
            .from(playerProfiles)
            .where(and(...conditions))
            .orderBy(sql`RANDOM()`)
            .limit(limit);

        // Map to base slot assignment payloads (slotIndex will be bound by the orchestrator)
        return selectedUsers.map((user: { userId: any; }) => ({
            targetUserId: user.userId,
            exerciseFleetTemplateCode: null,
            units: null,
        }));
    }

    public getFleetTemplate(code: NpcFleetTemplateCode) {
        const template = NPC_FLEET_COMPOSITION_TEMPLATES[code];
        return {
            exerciseFleetTemplateCode: code,
            ...template,
        };
    }

    /**
     * Returns all equipment loadout templates available for a given ship type,
     * with each template's key injected as its `exerciseEquipmentTemplateCode`.
     */
    private getEquipmentLoadoutsForShipType(shipType: ShipType) {
        const loadoutsRecord = (
            NPC_EQUIPMENT_LOADOUT_TEMPLATES as Partial<
                Record<ShipType, Record<string, NpcEquipmentLoadoutTemplate>>
            >
        )[shipType];
        if (!loadoutsRecord) {
            return [];
        }

        return Object.entries(loadoutsRecord).map(([code, template]) => ({
            exerciseEquipmentTemplateCode: code,
            ...(template as NpcEquipmentLoadoutTemplate),
        }));
    }
    /**
     * Resolves a real player defender fleet at battle start:
     * 1. Fetch user level and username.
     * 2. Query fleet and fleet_members table to compose the fleet. Always grab from Slot 1.
     * 3. Fallback: Should be unnecessary. A player who has a fleet record will always have at least one member in it due to application logic restriction
     * 4. Compute live stats and return immutable EnemyFleetSnapshot.
     */
    public async resolvePlayerEnemyFleetSnapshot(
        targetUserId: number,
        playerLevel: number
    ): Promise<any> {
        //throw new Error("Not implemented");

        return await db.transaction(async (tx) => {
            // 1. Fetch user profile for level and username/display metadata
            const playerProfile = await tx.query.playerProfiles.findFirst({
                where: eq(playerProfiles.userId, targetUserId),
                with: {
                    user: {
                        columns: {
                            username: true,
                        },
                    }
                }
            });

            // 2. Query fleet 1 and its members, including roster entries and equipped gear
            const fleet1 = await tx.query.fleets.findFirst({
                where: and(
                    eq(fleets.userId, targetUserId),
                    eq(fleets.fleetNumber, 1)
                ),
                with: {
                    members: {
                        orderBy: [asc(fleetMembers.slotIndex)],
                        with: {
                            rosterEntry: {
                                with: {
                                    shipTemplate: true,
                                    equipmentAssignments: {
                                        with: {
                                            //equipmentTemplateCode: true,
                                            equipmentInstance: true
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });

            // 3. Fallback validation
            if (!fleet1 || !fleet1.members || fleet1.members.length === 0) {
                throw new Error(
                    `[PVP Battle] Target user ${targetUserId} has no active Fleet 1 members configured.`
                );
            }

            // 4. Map roster entries and assigned equipment instances into snapshot units
            const units = fleet1.members.map((member) => {
                const roster = member.rosterEntry;
                if (!roster) {
                    throw new Error(
                        `[PVP Battle] Fleet member ${member.id} for user ${targetUserId} has no roster entry.`
                    );
                }

                const assignments = roster.equipmentAssignments ?? [];
                const equipmentCodes: string[] = assignments
                    .map((assignment: any) => {
                        const inst = assignment?.equipmentInstance;
                        return inst?.equipmentTemplateCode ?? inst?.code ?? null;
                    })
                    .filter((code: unknown): code is string => typeof code === "string" && code.length > 0);

                return {
                    unitTemplateCode: roster.shipTemplateCode,
                    unitLevel: roster.level,
                    equipmentCodes,
                    unitName: roster.shipTemplate.name
                };
            });

            const snapshot: EnemyFleetSnapshot = {
                isNpc: false,
                targetUserId,
                displayName: playerProfile?.user.username ?? `Player #${targetUserId}`,
                targetUserLevel: playerProfile?.level ?? playerLevel,
                units,
            };

            return snapshot;
        });
    }
    /**
     * Retrieves a lightweight preview snapshot of a player defender fleet:
     * 1. Fetch username from the users table and level from playerProfiles.
     * 2. Query Fleet 1 and its members (always Slot 1).
     * 3. Map basic ship details and levels for the UI preview.
     */
    public async retrievePlayerEnemyFleetSnapshot(
        targetUserId: number, //This is the ID of the player who has been chosen to fight player A (the user)
        playerLevel: number
    ) {
        return await db.transaction(async (tx) => {
            // 1. Fetch user account metadata (username) and profile level
            const targetUser = await tx.query.users.findFirst({
                where: eq(users.id, targetUserId),
                columns: { username: true },
                with: {
                    playerProfile: {
                        columns: { level: true },
                    },
                },
            });

            // 2. Query Fleet 1 and its ordered members, pulling the ship template code and level from rosterEntries
            const fleet1 = await tx.query.fleets.findFirst({
                where: and(
                    eq(fleets.userId, targetUserId),
                    eq(fleets.fleetNumber, 1)
                ),
                with: {
                    members: {
                        orderBy: [asc(fleetMembers.slotIndex)],
                        with: {
                            rosterEntry: {
                                columns: {
                                    shipTemplateCode: true,
                                    level: true,
                                },
                            },
                        },
                    },
                },
            });

            // 3. Fallback validation
            if (!fleet1 || !fleet1.members || fleet1.members.length === 0) {
                throw new Error(`[PVP Preview] Target user ${targetUserId} has no active Fleet 1 members configured.`);
            }

            // 4. Map minimal preview data for the UI
            const units = fleet1.members.map((member) => {
                const roster = member.rosterEntry;
                return {
                    slotIndex: member.slotIndex,
                    unitTemplateCode: roster?.shipTemplateCode ?? null,
                    unitLevel: roster?.level ?? 1,
                };
            });

            return {
                isNpc: false,
                targetUserId,
                userName: targetUser?.username ?? `Player #${targetUserId}`,
                userLevel: targetUser?.playerProfile?.level ?? playerLevel,
                units,
            };
        });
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
     * Retrieves a lightweight preview snapshot of an NPC defender fleet:
     * 1. Fetch directly from table player_exercise_board
     * * 2. Grab the right slotIndex where targetUserId is null (NPC slot)
     * 3. Map basic ship details and levels for the UI preview.
     */
    public async retrieveNpcEnemyFleetSnapshot(
        targetUserId: number, //This is the player requesting the data
        slotIndex: number
    ) {
        return await db.transaction(async (tx) => {
            // 1. Fetch directly from player_exercise_board for the user and slot index, ensuring it's an NPC slot
            const boardSlot = await tx.query.playerExerciseBoard.findFirst({
                where: and(
                    eq(playerExerciseBoard.userId, targetUserId),
                    eq(playerExerciseBoard.slotIndex, slotIndex),
                    isNull(playerExerciseBoard.targetUserId)
                ),
            });

            // 2. Fallback validation
            if (!boardSlot) {
                throw new Error(`[PVP Preview] No NPC exercise slot found at index ${slotIndex} for user ${targetUserId}.`);
            }

            // 3. Extract and parse the NpcFleetPayload structure from the jsonb column
            const payload = boardSlot.npcFleetPayload as {
                exerciseFleetTemplateCode: string;
                units: Array<{
                    unitTemplateCode: string;
                    unitLevel: number;
                    equipmentCodes: string[];
                }>;
            } | null;

            const rawUnits = payload?.units ?? [];
            const fleetCode = payload?.exerciseFleetTemplateCode ?? "AI Fleet";

            // 4. Map basic ship details and levels for the UI preview
            const units = rawUnits.map((unit, idx) => ({
                slotIndex: idx + 1,
                unitTemplateCode: unit.unitTemplateCode,
                unitLevel: unit.unitLevel,
            }));

            return {
                isNpc: true,
                targetUserId: null,
                userName: `Exercise Fleet (${fleetCode})`,
                userLevel: units.length > 0 ? units[0].unitLevel : 1,
                units,
            };
        });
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
        // TODO: BUG. THIS CAN RETRIEVE THE PLAYER THEMSELVES AS A TARGET.
        return await db.transaction(async (tx) => {
            // 1. Verify player existence and get level
            const player = await tx.query.playerProfiles.findFirst({
                where: eq(playerProfiles.userId, userId),
            });

            if (!player) {
                throw new Error(`Player #${userId} does not exist.`);
            }

            // 2. Fetch all board slots for this user (slots 0 through 4)
            let boardSlots = await tx.query.playerExerciseBoard.findMany({
                where: eq(playerExerciseBoard.userId, userId),
                orderBy: [asc(playerExerciseBoard.slotIndex)],
            });

            // 3. Determine if refresh is required (if any slots are missing or the board is older than window start)
            const lastRefresh = boardSlots.length > 0 ? boardSlots[0].refreshedAt : undefined;
            const lastRefreshInstance = this.getCurrentPvpWindowStart();

            if (boardSlots.length === 0 || (lastRefresh && lastRefresh.getTime() < lastRefreshInstance.getTime())) {
            // Trigger full cycle generation which populates player_exercise_board
                await this.generateCycleAssignments(userId, player.level);

                // Re-fetch the newly generated board slots
                boardSlots = await tx.query.playerExerciseBoard.findMany({
                    where: eq(playerExerciseBoard.userId, userId),
                    orderBy: [asc(playerExerciseBoard.slotIndex)],
                });
            }

            // 4. Transform each slot into the display structure
            const slots: ExerciseBoardDisplaySlot[] = [];

            for (const slot of boardSlots) {
                let opponentName = "Unknown Opponent";
                let opponentLevel = 1;
                let isNpc = true;
                let units: ExerciseUnit[] = [];

                if (slot.targetUserId !== null) {
                    // --- REAL PLAYER OPPONENT ---
                    isNpc = false;

                    // Fetch target player info via relation
                    const targetUser = await tx.query.users.findFirst({
                        where: eq(users.id, slot.targetUserId),
                        columns: { username: true },
                        with: {
                            playerProfile: {
                                columns: { level: true },
                            },
                        },
                    });

                    opponentName = targetUser?.username ?? `Player #${slot.targetUserId}`;
                    opponentLevel = targetUser?.playerProfile?.level ?? 1;

                    // Fetch Fleet 1 members for preview units
                    const fleet1 = await tx.query.fleets.findFirst({
                        where: and(
                            eq(fleets.userId, slot.targetUserId),
                            eq(fleets.fleetNumber, 1)
                        ),
                        with: {
                            members: {
                                orderBy: [asc(fleetMembers.slotIndex)],
                                with: {
                                    rosterEntry: {
                                        columns: {
                                            shipTemplateCode: true,
                                            level: true,
                                        },
                                        with: {
                                            shipTemplate: {
                                                columns: {
                                                    name: true,
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    });

                    if (fleet1 && fleet1.members) {
                        units = fleet1.members
                            .filter((member) => member.rosterEntry?.shipTemplateCode)
                            .map((member) => {
                                const roster = member.rosterEntry!;
                                return {
                                    unitTemplateCode: roster.shipTemplateCode,
                                    unitLevel: roster.level,
                                    unitName: roster.shipTemplate?.name
                                };
                            });
                    }
                } else if (slot.npcFleetPayload) {
                    // --- NPC OPPONENT ---
                    isNpc = true;
                    const payload = slot.npcFleetPayload;
                    opponentName = `NPC Exercise Fleet`;

                    const rawUnits = payload.units ?? [];
                    units = rawUnits.map((u) => ({
                        unitTemplateCode: u.unitTemplateCode,
                        unitLevel: u.unitLevel,
                        unitName: u.unitName
                    }));

                    opponentLevel = units.length > 0 ? units[0].unitLevel : 1;
                }

                slots.push({
                    slotIndex: slot.slotIndex,
                    isDefeated: slot.isDefeated,
                    opponentName,
                    opponentLevel,
                    resultRank: (slot as any).resultRank ?? null, // Fallback if resultRank column exists or is tracked dynamically
                    isNpc,
                    units,
                });
            }
            console.log(slots)
            // 5. Compute next reset time (e.g., end of the current window or next window boundary)
            const nextResetAt = this.getNextPvpWindowStart().toISOString();

            return {
                nextResetAt,
                slots,
            };
        });
    }


    /** 
     * POST /api/player/exercise-setting-modification
     * 1. Query target player
     * 2. Validate
     * 3. Update the setting.
     */
    public async updateExerciseSetting(targetUserId: number, newSetting: ExerciseSettingTypes): Promise<any> {
        return await db.transaction(async (tx) => {
            // 1. Fetch user profile
            const playerProfile = await tx.query.playerProfiles.findFirst({
                where: eq(
                    playerProfiles.userId, targetUserId
                ),
            })

            if (!playerProfile) {
                throw new Error(`Player ${targetUserId} does not exist.`)
            }

            const [updatedProfile] = await tx
                .update(playerProfiles)
                .set({ exerciseSetting: newSetting })
                .where(eq(playerProfiles.userId, targetUserId))
                .returning({
                    userId: playerProfiles.userId,
                    exerciseSetting: playerProfiles.exerciseSetting,
                });

            return updatedProfile;
        })
    }


    /**
     * GET /api/exercise/get-exercise-setting
     * 1. Query target player profile
     * 2. Return stored exercise setting and next cycle time
     */
    public async retrieveExerciseSetting(targetUserId: number): Promise<{
        userId: number;
        exerciseSetting: string | null;
        nextResetAt: string;
    }> {
        return await db.transaction(async (tx) => {
            const playerProfile = await tx.query.playerProfiles.findFirst({
                where: eq(playerProfiles.userId, targetUserId),
                columns: {
                    userId: true,
                    exerciseSetting: true,
                },
            });

            if (!playerProfile) {
                throw new Error(`Player ${targetUserId} does not exist.`);
            }

            const nextResetAt = this.getNextPvpWindowStart().toISOString();

            return {
                userId: playerProfile.userId,
                exerciseSetting: playerProfile.exerciseSetting ?? null,
                nextResetAt,
            };
        });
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

async function main() {
    console.log("Initializing ExercisePVPService live database test...");

    // Pass your actual progression service dependency (or stub if lightweight)
    const mockProgressionService = {} as any;
    const pvpService = new ExercisePVPService(mockProgressionService);

    try {
        // 2. Fetch or pick a real test user from your database
        const testUser = await db.query.users.findFirst();

        if (!testUser) {
            console.error("No users found in the database. Please seed at least one user to run this test.");
            process.exit(1);
        }

        // Fetch their profile to get their level
        const profile = await db.query.playerProfiles.findFirst({
            where: eq(playerProfiles.userId, testUser.id),
        });

        const playerLevel = profile?.level ?? 15;
        console.log(`Running generateCycleAssignments for User ID: ${testUser.id} at Level ${playerLevel}...`);

        // 3. Call the actual orchestrator using your real database connection
        //const assignments = await pvpService.generateCycleAssignments(testUser.id, playerLevel);
        const assignments = await pvpService.getBoard(testUser.id)
        console.log("\n--- Generated Cycle Assignments Result ---");
        console.log(JSON.stringify(assignments, null, 2));

        console.log("\nLive database test completed successfully!");
    } catch (error) {
        console.error("Live database test failed:", error);
    } finally {
        // Close database connection if your client requires it
        process.exit(0);
    }
}

// main();
//pnpm exec tsx src/services/exercise.service.ts