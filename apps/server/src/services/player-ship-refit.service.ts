
import {
    fleets,
    fleetMembers,
    rosterEntries,
    playerAccountCaps,
    rosterEquipmentAssignments,
    shipEquipmentRestrictions
} from '../db/schema';
import { eq, max, and, sql, inArray, notInArray, asc, or } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client
import { PlayerRoster } from '@deephorizon/shared'
import { PlayerRosterService } from './player-roster.service';

type EquipmentActionPayload = {
    targetSlotIndex: number; 
    incomingPlayerEquipmentId?: number | null; 
    isStripShip?: boolean; 
};

export class PlayerShipRefitService {
    constructor(private playerRosterService: PlayerRosterService) { }

    public async retrieveEquipmentDetails(userId: number, targetEquipmentId:number, tx?:any){
        const client = (tx ?? db) as typeof db;

        const equipment = await client.query.rosterEquipmentAssignments.findFirst({
            where: and(
                eq(rosterEquipmentAssignments.playerEquipmentId, targetEquipmentId),
                eq(rosterEquipmentAssignments.userId, userId)
            ),
            with: {
            equipmentInstance: {
                with: {
                    template: {
                        columns: {
                            type: true,
                        }
                    }
                }
            }
        }});
        

        if (!equipment) return undefined;

        return {
            userId: equipment.userId,
            slotIndex: equipment.slotIndex,
            playerShipId: equipment.playerShipId,
            playerEquipmentId: equipment.playerEquipmentId,
            equipmentType: equipment.equipmentInstance?.template?.type ?? null,
        };
        
    }

    public async retrieveEquipmentAssignment(userId: number, targetEquipmentId: number, tx?: any){
        const client = (tx ?? db) as typeof db;

        const equipment = await client.query.rosterEquipmentAssignments.findFirst({
            where: and(
                eq(rosterEquipmentAssignments.playerEquipmentId, targetEquipmentId),
                eq(rosterEquipmentAssignments.userId, userId)
            ),
            columns: {
                slotIndex: true,
                playerShipId: true,
                playerEquipmentId: true,
            }
        })

        return equipment // Undefined if not found
    }

    public async retrieveShipDetails(userId: number, targetPlayerShipId: number, tx?: any) {
        const client = (tx ?? db) as typeof db;

        const ship = await client.query.rosterEntries.findFirst({
            where: and(
                eq(rosterEntries.userId, userId),
                eq(rosterEntries.playerShipId, targetPlayerShipId)
            ),
            with: {
                shipTemplate: {
                    columns: {
                        code: true,       // Needed for specific hull overrides
                        shipType: true,   // Needed for broad hull class rules
                        slotCount: true,
                        launchYear: true,
                    },
                },
                equipmentAssignments: {
                    with: {
                        equipmentInstance: true,
                    },
                },
            },
        });

        if (!ship) return null;
        // 2. Fetch all applicable restrictions (Class-level OR Ship-specific)
        const restrictions = await client.query.shipEquipmentRestrictions.findMany({
            where: or(
                eq(shipEquipmentRestrictions.shipType, ship.shipTemplate.shipType),
                eq(shipEquipmentRestrictions.shipTemplateCode, ship.shipTemplate.code)
            ),
        });
        const allowedEquipmentTypes = [...new Set(restrictions.map((r) => r.allowedEquipmentType))];

        // Calculate total active slots available to this specific ship
        const totalSlots = ship.shipTemplate.slotCount + ship.extraSlotsAdded;

        // Map existing assignments for O(1) lookup by slotIndex
        const assignmentMap = new Map(
            ship.equipmentAssignments.map(a => [a.slotIndex, a])
        );

        // Generate the contiguous array of slots, padding with empty slots where necessary
        const equipmentSlots = Array.from({ length: totalSlots }, (_, index) => {
            const assignment = assignmentMap.get(index);
            const instance = assignment?.equipmentInstance;

            return {
                slotIndex: index,
                isEmpty: !assignment,

                // Fallback to 0, or preferably a static template value if the slot is empty
                planesAllocated: assignment?.planesAllocated ?? 0,

                playerEquipmentId: assignment?.playerEquipmentId ?? null,
                equipmentTemplateCode: instance?.equipmentTemplateCode ?? null,
                upgradeLevel: instance?.upgradeLevel ?? null,
                isEquipmentLocked: instance?.isLocked ?? null,
            };
        });

        return {
            playerShipId: ship.playerShipId,
            limitBreakData: {
                limitBreakCount: ship.limitBreakCount,
                extraSlotsAdded: ship.extraSlotsAdded,
                maxLevel: ship.maxLevel,
            },
            airplaneData: {
                currentAirplaneCount: ship.currentAirplaneCount,
                maxAirplaneCount: ship.maxAirplaneCount,
            },
            equipmentSlots,
            allowedEquipmentTypes
        };
    }

    /**
     * Master Controller for modifying fleet assignments.
     * 
     * ARCHITECTURE: "Static Slots" / No-Delete Model
     * This system treats `rosterEquipmentAssignments` database rows as fixed "chairs" (Slot 0, Slot 1, etc.) 
     * associated with a specific rosterEntry. We strictly avoid deleting rows or modifying the `slotIndex`.
     * Instead, equipment movements are handled by updating the `playerEquipmentId`
     * sitting in the chair.
     * 
     * === SCENARIO MAPPING ===
     * 
     * --- Insertions & Moves (`assignToEmptySlot`) ---
     * - Scenario A: Target ship has an empty equipment slot.
     * --- Swaps & Replacements
     * - Scenario B: Target ship has no empty slots. Equipment is coming in unassigned. Unassign from target Slot, Assign Equipment to target Slot
     * - Scenario C: Target ship has occupied slots. Equipment is being moved from Slot A to Slot B. Switch Equipment places.
     * - Scenario D: Target ship has empty/occupied slots. Equipment A is already assigned. If empty slot, unassign from original ship, assign to target ship.
     * - Scenario D2: If occupied slot, only unassign from original ship, unassign Equipment B from occupied slot, assign Equipment A to target ship. 
     *   Equipment B goes back to inventory.
     * --- Removal
     * - Scenario E: Target ship has occupied slots. Equipment is being unassigned from Slot B. Slot C is occupied. 
     *   Slot C's contents should shift upwards to occupy slot B's position
     * - Scenario F: Target ship has occupied slots. We remove all. Planes allocated should remain untouched, unless a 'flag' is provided as part of params/props.
     * --- Guards
     * - No empty slots above an occupied slot. Example: 5 Slots. Slot E cannot be occupied if A, B, C, D are not occupied. If an assignment comes in, we put it into A.
     * - Equipment can only go on ships that allow that piece of equipment.
     * - rosterEquipmentAssignments has uniqueIndex on playerEquipmentId, so the process must be removal first, then assignment
     * - SlotIndex must not be greater than shipTemplate.slotCount + ship.extraSlotsAdded
     * - Ensure userId of playerEquipment match userId of rosterEquipmentAssignments
     * - Make sure equipment is not assigned to two different ships in the same payload
     * - Make sure launchYear of Ship, and serviceYear of equipmentTemplate of equipment to be assigned is not more than 20. This is to prevent
     * an old ship from 1880 equipping a piece of equipment from 1990. That's physically impossible. 
     * --- Considerations
     * - Plane Capacity. If a plane moves up from say Slot C to Slot B, and Slot C has a capacity of 10, and Slot B has a capacity of 20. 
     * Executive Decision: We don't do anything. We let it happen. Plane now has 20, while Slot C is empty with 10.
     */


    /**
     * MASTER CONTROLLER: Routes the incoming frontend payload to the correct scenario handler.
     * Prevents database swap traps and enforces the "Static Slots" architecture.
     */
    public async processEquipmentAction(
        tx: any, 
        userId: number, 
        targetPlayerShipId: number, 
        payload: EquipmentActionPayload
    ) {
        let {targetSlotIndex, incomingPlayerEquipmentId, isStripShip} = payload

        return await db.transaction(async(tx)=>{
            const playerShipDetail = await this.retrieveShipDetails(userId, targetPlayerShipId, tx)

            if (!playerShipDetail){
                return {type:"ERROR", success: false}
            }

            const targetSlot = playerShipDetail?.equipmentSlots.find(
                (slot) => slot.slotIndex === targetSlotIndex
            )

            const isOccupied = targetSlot ? !targetSlot.isEmpty: false;


            if (incomingPlayerEquipmentId == null || undefined)
            {
                return await this.handleStripShip(userId, targetPlayerShipId, tx)
            }

            const isAlreadyOnShip = playerShipDetail?.equipmentSlots.find(
                (slot=> slot.playerEquipmentId === incomingPlayerEquipmentId)
            )

            const targetEquipmentTag = await this.retrieveEquipmentDetails(userId, incomingPlayerEquipmentId)
            const isValidEquipment = await this.validateAllowedEquipmentType(playerShipDetail.allowedEquipmentTypes, targetEquipmentTag?.equipmentType)

            const slotCheck = await this.validateSlotBounds(targetSlotIndex, playerShipDetail.equipmentSlots.length)

            const isOnAnotherShip = await this.retrieveEquipmentAssignment(userId, incomingPlayerEquipmentId, tx)
            if (isOccupied)
            {
                if (isAlreadyOnShip){
                    return await this.handleSwap(userId, playerShipDetail, payload, tx )
                }
                return await this.handleAssignment(userId, playerShipDetail, payload, tx)
            }

        })









        // 1. Fetch current state via retrieveShipDetails
        // 2. Run Global Guards (Ownership, Slot Bounds, Tech Era, Allowed Types, Duplicates)
        // 3. Route to the correct Scenario (A-F)
        throw new Error("Not implemented");
    }

    // ==========================================
    // SCENARIO HANDLERS
    // ==========================================

    /**
     * Scenarios A, B, & D: Assigning a new piece of equipment from inventory or another ship.
     * Target slot is either empty (A), or occupied and returning to inventory (B).
     */
    private async handleAssignment(
        userId: number, 
        shipState: any, 
        payload: EquipmentActionPayload,
        tx: any, 
    ) {
        // Enforces: "No empty slots above an occupied slot." 
        // Overrides targetSlotIndex to the lowest available empty slot if necessary.
        throw new Error("Not implemented");
    }

    /**
     * Scenarios C & D2: Swapping equipment between slots, or cross-swapping between ships.
     * Handles the 4-step database update to bypass the playerEquipmentId uniqueIndex constraint.
     */
    private async handleSwap(
        userId: number, 
        shipState: any, 
        payload: EquipmentActionPayload,
        tx: any, 
    ) {
        // 1. Nullify Slot A
        // 2. Nullify Slot B
        // 3. Assign Eq B to Slot A (or inventory)
        // 4. Assign Eq A to Slot B
        throw new Error("Not implemented");
    }

    /**
     * Scenario E: Removing equipment from an occupied slot.
     * Triggers the cascading shift to ensure no empty gaps exist between equipped items.
     * WARNING: Must recalculate planesAllocated based on the new physical slot indices.
     */
    private async handleUnassignAndCascade(
        userId: number, 
        targetShipId: number, 
        targetSlotIndex: number,
        tx: any, 
    ) {
        const client = (tx ?? db) as typeof db;

        await client.update(rosterEquipmentAssignments)
        .set({playerEquipmentId: null})
        .where(
            and(
                eq(rosterEquipmentAssignments.userId, userId),
                eq(rosterEquipmentAssignments.playerShipId, targetShipId),
                eq(rosterEquipmentAssignments.slotIndex, targetSlotIndex)))


        const currentAssignments = await client.query.rosterEquipmentAssignments.findMany({
            where: and(
                eq(rosterEquipmentAssignments.userId, userId),
                eq(rosterEquipmentAssignments.playerShipId, targetShipId)
            ),
            orderBy: (table, { asc }) => [asc(table.slotIndex)],
        });
        // 3. Extract all currently active (non-null) equipment IDs, preserving their order
        const activeEquipmentIds = currentAssignments
            .map(a => a.playerEquipmentId)
            .filter((id): id is number => id !== null);

        // 4. Re-assign them sequentially back into the physical slot chairs
        for (let i = 0; i < currentAssignments.length; i++) {
            const slot = currentAssignments[i];
            // If we have an active equipment ID for this index, assign it. Otherwise, set to null.
            const newEquipmentId = activeEquipmentIds[i] ?? null;

            // Update the slot row if its contents changed
            if (slot.playerEquipmentId !== newEquipmentId) {
                await client.update(rosterEquipmentAssignments)
                    .set({ 
                        playerEquipmentId: newEquipmentId,
                        // Optional: reset planes to 0 if shifting into an empty/new slot, 
                        // or let your plane-allocation logic handle it downstream.
                        // planesAllocated: newEquipmentId === null ? 0 : slot.planesAllocated 
                    })
                    .where(
                        and(
                            eq(rosterEquipmentAssignments.userId, userId),
                            eq(rosterEquipmentAssignments.playerShipId, targetShipId),
                            eq(rosterEquipmentAssignments.slotIndex, slot.slotIndex)
                        )
                    );
            }
        }

        return {type:"UNASSIGN", success: true};
    }

    /**
     * Scenario F: Stripping the ship completely.
     * Bulk updates all assigned rows for this playerShipId to playerEquipmentId = null.
     */
    private async handleStripShip(
        userId: number, 
        targetPlayerShipId: number,
        tx: any, 
    ) {
        
        const client = (tx ?? db) as typeof db;

        await client.update(rosterEquipmentAssignments)
        .set({playerEquipmentId: null})
        .where(
            and(
                eq(rosterEquipmentAssignments.userId, userId),
                eq(rosterEquipmentAssignments.playerShipId, targetPlayerShipId)))
        
        return {type: "STRIP", success: true};
    }

    // ==========================================
    // GUARDS & VALIDATORS
    // ==========================================

    /**
     * GUARD: Ensures the equipment template's serviceYear is not more than 20 years 
     * newer than the ship template's launchYear.
     */
    private validateTechEraThreshold(shipLaunchYear: number, equipmentServiceYear: number): void {
        const TECH_ERA_THRESHOLD_YEARS = 20;
        if (equipmentServiceYear > (shipLaunchYear + TECH_ERA_THRESHOLD_YEARS)) {
            throw new Error(`Generation Gap Out of Bounds: This hull framework (${shipLaunchYear}) cannot support systems designed in ${equipmentServiceYear}.`);
        }
    }

    /**
     * GUARD: Ensures the equipment tag exists in the allowedEquipmentTypes array for this ship.
     */
    private validateAllowedEquipmentType(
        allowedTypes: string[] | null | undefined,
        equipmentType: string | null | undefined
    ): boolean {
        if (!allowedTypes || allowedTypes.length === 0) {
            throw new Error("This ship has no allowedTypes. This is not supposed to happen.");
        }

        if (!equipmentType || !allowedTypes.includes(equipmentType)) {
            throw new Error(`Equipment type '${equipmentType ?? "unknown"}' is not allowed on this ship.`);
        }

        // Use .includes() instead of the 'in' operator, which checks indices rather than values
        if (!allowedTypes.includes(equipmentType)) {
            throw new Error(`Equipment type '${equipmentType}' is not allowed on this ship.`);
        }
        return true
    }

    /**
     * GUARD: Ensures the slotIndex requested does not exceed ship base slots + extraSlotsAdded.
     */
    private validateSlotBounds(requestedSlot: number, totalSlots: number): boolean {
        if (requestedSlot > totalSlots)
            {return false}
        return true

        throw new Error("Not implemented");
    }
    
    /**
     * GUARD: Prevents a single payload from duplicating an item across multiple slots/ships.
     */
    private validateNoDuplicateAssignmentsInPayload(): void {
         throw new Error("Not implemented");
    }
}


// OLD ARTIFACT CODE. Probably usable.
// export async function equipItem(userId: number, rosterEntryId: number, playerEquipmentId: number, slotIndex: number) {    
//     // 1. Destructure the joined tables out of the query result
//     const [result] = await db.select()
//         .from(rosterEntries)
//         .innerJoin(shipTemplates, eq(rosterEntries.shipTemplateCode, shipTemplates.code))
//         .where(
//             and(
//                 eq(rosterEntries.id, rosterEntryId),
//                 eq(rosterEntries.userId, userId) // Security Fix: Enforce ownership!
//             )
//         );

//     if (!result) throw new Error("Roster entry not found.");
    
//     // Alias them for readability
//     const unitRoster = result.roster_entries;
//     const unitTemplate = result.ship_templates;

//     const [gearResult] = await db.select()
//         .from(playerEquipment)
//         .innerJoin(equipmentTemplates, eq(playerEquipment.equipmentTemplateCode, equipmentTemplates.code))
//         .where(
//             and(
//                 eq(playerEquipment.id, playerEquipmentId),
//                 eq(playerEquipment.userId, userId) // Security Fix: Enforce ownership!
//             )
//         );
        
//     if (!gearResult) throw new Error("Equipment not found.");
    
//     const gearTemplate = gearResult.equipment_templates;

//     // 2. Perform faction gear restrictions using the aligned schema values
//     const isUnitAbyssal = unitTemplate.templateType === 'abyssal_unit'; // or 'abyssal_unit' depending on your enum
//     const isGearAbyssal = gearTemplate.isAbyssalGear;

//     if (isUnitAbyssal && !isGearAbyssal) {
//         throw new Error("Captured bosses can only equip hostile-faction equipment.");
//     }
    
//     if (!isUnitAbyssal && isGearAbyssal) {
//         throw new Error("Friendly units cannot equip hostile-faction equipment.");
//     }

//     // 🌟 3. Execute the Unified Era, Caliber, and Custom Slot Allowlist Validations
//     const validation = await verifyEquipmentDeployment({
//         shipTemplateCode: unitTemplate.code,
//         shipType: unitTemplate.shipType as any, // Casted safely to match our valid validation bounds
//         shipLaunchYear: unitTemplate.launchYear ?? 1900,
//         equipmentType: gearTemplate.type,
//         equipmentServiceYear: gearTemplate.serviceYear,
//         targetSlotIndex: slotIndex
//     });

//     if (!validation.allowed) {
//         throw new Error(`[INVALID LAYOUT ALTERATION]: ${validation.reason}`);
//     }

//     // Proceed with assignment...
// }


// // Inside your combat or stat calculation engine
// function calculateCurrentStat(baseStat: number, currentUpgradeLevel: number): number {
//     const PERCENT_PER_LEVEL = 0.04; // 4% per level
//     return baseStat * (1 + (currentUpgradeLevel * PERCENT_PER_LEVEL));
// }

// export interface EquipValidationRequest {
//     shipTemplateCode: string; // 🌟 Track variant id to enable custom explicit hull overrides
//     shipType: "coastal" | "destroyer" | "light_cruiser" | "heavy_cruiser" | "aircraft_carrier" | "battleship" | "auxiliary" | "submarine"; // 🌟 Added submarine bound
//     shipLaunchYear: number;
//     equipmentType: typeof equipmentTagEnum.enumValues[number];
//     equipmentServiceYear: number;
//     targetSlotIndex: number; // 🌟 Track individual target slots
// }


// export async function verifyEquipmentDeployment(req: EquipValidationRequest): Promise<{ allowed: boolean; reason?: string }> {
    
//     // --- RULE A: CHRONOLOGICAL ERA BOUNDARY CHECK ---
//     // Prevents older ship generations from using highly advanced hardware variants
//     const TECH_ERA_THRESHOLD_YEARS = 20;
    
//     if (req.equipmentServiceYear > (req.shipLaunchYear + TECH_ERA_THRESHOLD_YEARS)) {
//         return {
//             allowed: false,
//             reason: `Generation Gap Out of Bounds: This hull framework (${req.shipLaunchYear}) cannot support systems designed in ${req.equipmentServiceYear}.`
//         };
//     }

//     // --- RULE B: CALIBER SPECIFIC WEIGHT VERIFICATIONS ---
//     // Protects hull weight capacities from invalid gear sizes
    
//     // 1. Destroyers cannot mount cruiser or capital batteries
//     if (req.shipType === "destroyer") {
//         if (req.equipmentType === "main_gun_medium" || req.equipmentType === "main_gun_large") {
//             return { allowed: false, reason: "Structural Constraint: Destroyer hulls cannot support Medium or Large main artillery mountings." };
//         }
//     }

//     // 2. Cruisers are blocked from mounting dreadnought/battleship calibers
//     if (req.shipType === "light_cruiser" || req.shipType === "heavy_cruiser") {
//         if (req.equipmentType === "main_gun_large") {
//             return { allowed: false, reason: "Stability Limit: Cruiser deck frames cannot withstand the structural recoil of Large capital weaponry." };
//         }
//     }

//     // 3. Coastal defense and Auxiliaries can only equip light small weapons
//     if (req.shipType === "coastal" || req.shipType === "auxiliary") {
//         const structuralAllowlist = ["main_gun_small", "secondary_gun_small", "auxiliary", "drum", "special"];
//         if (!structuralAllowlist.includes(req.equipmentType)) {
//             return { allowed: false, reason: "Displacement Cap: Support or coastal hulls can only accommodate Small hardware classes." };
//         }
//     }

//     // --- RULE C: 🌟 CUSTOM ALLOWLIST MATRIX VERIFICATIONS ---
//     // Pulls explicit configurations from DB to check if this equipment tag is blocked or allowed
//     const lookupRules = await db.select()
//         .from(shipEquipmentRestrictions)
//         .where(
//             and(
//                 // Matches explicit item template variations OR global weight class type mappings
//                 or(
//                     eq(shipEquipmentRestrictions.shipTemplateCode, req.shipTemplateCode),
//                     eq(shipEquipmentRestrictions.shipType, req.shipType)
//                 ),
//                 // Evaluates if structural restriction applies globally to all slots (null) or a specific target index
//                 or(
//                     eq(shipEquipmentRestrictions.slotIndex, req.targetSlotIndex),
//                     isNull(shipEquipmentRestrictions.slotIndex)
//                 )
//             )
//         );

//     // If an asset class has rules specified in the database, it becomes an enforced Allowlist.
//     if (lookupRules.length > 0) {
//         const isExplicitlyPermitted = lookupRules.some(rule => rule.allowedEquipmentType === req.equipmentType);
        
//         if (!isExplicitlyPermitted) {
//             return {
//                 allowed: false,
//                 reason: `Deployment Denied: Equipment type [${req.equipmentType}] is unauthorized on this hull variant (${req.shipType}) or target slot assignment.`
//             };
//         }
//     }

//     return { allowed: true };
// }