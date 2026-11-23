
import {
    fleets,
    fleetMembers,
    rosterEntries,
    playerEquipment,
    playerAccountCaps,
    rosterEquipmentAssignments,
    shipEquipmentRestrictions,
    shipTemplates
} from '../db/schema';
import { eq, max, and, sql, inArray, notInArray, asc, or, isNotNull } from 'drizzle-orm';
import { db } from '../db/client';
import { calculateBulkModernization, ModernizationStats, getHangarExpansionRule, PlayerRoster, BaseStatKey, STAT_CAP_KEYS, TECH_ERA_THRESHOLD_YEARS, STAT_CURRENT_KEY } from '@deephorizon/shared'
import { PlayerRosterService } from './player-roster.service';
import { ResourceService } from './resource.service';

type EquipmentActionPayload = {
    incomingPlayerEquipmentId?: number | null;
    targetSlotIndex?: number | null;
    isStripShip?: boolean;
};

export class PlayerShipRefitService {
    constructor(
        private playerRosterService: PlayerRosterService,
        private readonly playerResourceService: ResourceService
    ) { }

    public async retrieveEquipmentDetails(userId: number, targetEquipmentId: number, tx?: any) {
        const client = (tx ?? db) as typeof db;
        const equipment = await client.query.playerEquipment.findFirst({
            where: and(
                eq(playerEquipment.id, targetEquipmentId),
                eq(playerEquipment.userId, userId)
            ),
            with: {
                template: {
                    columns: {
                        type: true,
                        serviceYear: true,
                        isAbyssalGear: true,
                    },
                },
                // Fetch assignment information if it exists
                assignments: {
                    columns: {
                        slotIndex: true,
                        playerShipId: true,
                    },
                },
            },
        });

        if (!equipment) return undefined;

        // Get the first assignment record if equipped (or null/undefined if unequipped)
        const assignment = equipment.assignments?.[0];

        return {
            playerEquipmentId: equipment.id,
            userId: equipment.userId,
            // Equipment template specs
            equipmentType: equipment.template?.type ?? null,
            serviceYear: equipment.template?.serviceYear,
            faction: equipment.template?.isAbyssalGear ? "abyssal" : "normal",
            // Equipped state context
            isEquipped: Boolean(assignment),
            playerShipId: assignment?.playerShipId ?? null,
            slotIndex: assignment?.slotIndex ?? null,
        };

    }

    public async retrieveEquipmentAssignment(userId: number, targetEquipmentId: number, tx?: any) {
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
                        templateType: true,
                        originalShipCode: true,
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
            launchYear: ship.shipTemplate.launchYear,
            shipType: ship.shipTemplate.shipType,
            currentShipCode: ship.shipTemplate.code,
            originalShipCode: ship.shipTemplate.originalShipCode,
            bonusCapHP: ship.bonusCapHP,
            faction: ship.shipTemplate?.templateType === "abyssal_unit" ? "abyssal" : "normal",
            limitBreakData: {
                limitBreakCount: ship.limitBreakCount,
                extraSlotsAdded: ship.extraSlotsAdded,
                currentLevel: ship.level,
                maxLevel: ship.maxLevel,
            },
            aircraftData: {
                currentAircraftCount: ship.currentAircraftCount,
                maxAircraftCount: ship.maxAircraftCount,
            },
            equipmentSlots,
            allowedEquipmentTypes
        };
    }
    private async getBaselineShipStats(shipCode: string, tx?: any) {
        const client = tx ?? db;

        const [template] = await client
            .select({
                baseFirepower: shipTemplates.firepower,
                baseTorpedo: shipTemplates.torpedo,
                baseAa: shipTemplates.aa,
                baseArmor: shipTemplates.armor,
                baseHp: shipTemplates.hp,
                baseEvasion: shipTemplates.evasion,
                baseAircraftCount: shipTemplates.aircraftCount,
                baseAsw: shipTemplates.asw,
                baseSpeed: shipTemplates.speed,
                baseLos: shipTemplates.los,
                baseRange: shipTemplates.range,
                baseLuck: shipTemplates.luck,
            })
            .from(shipTemplates)
            .where(eq(shipTemplates.code, shipCode));

        if (!template) {
            throw new Error(`Ship template for code "${shipCode}" not found.`);
        }

        return template;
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
        let { targetSlotIndex, incomingPlayerEquipmentId, isStripShip } = payload

        return await db.transaction(async (tx) => {
            const playerShipDetail = await this.retrieveShipDetails(userId, targetPlayerShipId, tx)

            if (!playerShipDetail) {
                return { type: "ERROR", success: false }
            }

            // =========================================================================
            // ROUTE 1: REMOVAL & STRIPPING (No incoming equipment)
            // =========================================================================

            // Scenario F: Full Ship Strip
            if (isStripShip) {
                return await this.handleStripShip(userId, targetPlayerShipId, tx);
            }

            // Scenario E: Single Slot Removal + Cascade
            if (incomingPlayerEquipmentId == null) {
                if (targetSlotIndex !== undefined && targetSlotIndex !== null) {
                    return await this.handleUnassignAndCascade(userId, targetPlayerShipId, targetSlotIndex, tx);
                }
                throw new Error("Target slot index required for unassignment.");
            }


            // =========================================================================
            // ROUTE 2: EQUIPMENT ASSIGNMENT & SWAPS (Valid incoming equipment)
            // =========================================================================

            if (targetSlotIndex === undefined || targetSlotIndex === null) {
                throw new Error("Target slot index required for assignment.");
            }

            // --- GUARDS & VALIDATIONS ---

            // Guard 1: Slot Bounds Check
            await this.validateSlotBounds(
                targetSlotIndex,
                playerShipDetail.equipmentSlots.length
            );

            // Fetch details of incoming equipment (and ensure ownership)
            const targetEquipmentDetails = await this.retrieveEquipmentDetails(
                userId,
                incomingPlayerEquipmentId,
                tx
            );

            if (!targetEquipmentDetails) {
                throw new Error("Target equipment does not exist or does not belong to user.");
            }
            // Guard 2: Allowed Equipment Tag Check
            await this.validateAllowedEquipmentType(
                playerShipDetail.allowedEquipmentTypes,
                targetEquipmentDetails.equipmentType
            );

            // Guard 3: Tech Era Threshold Check (Equipment Service Year <= Ship Launch Year + 20)
            if (targetEquipmentDetails.serviceYear && playerShipDetail.launchYear) {
                await this.validateTechEraThreshold(
                    playerShipDetail.launchYear,
                    targetEquipmentDetails.serviceYear
                );
            }
            // Guard 4: Faction check (Abyssals can only equip Abyssal gear, normal can only equip normal)
            await this.validateFactionEquipment(targetEquipmentDetails.faction, playerShipDetail.faction)

            // --- SCENARIO ROUTING ---
            // Check target slot status
            const targetSlot = playerShipDetail.equipmentSlots.find(
                (slot) => slot.slotIndex === targetSlotIndex
            );
            const isOccupied = targetSlot ? !targetSlot.isEmpty : false;

            // Check if item is already on THIS ship
            const isAlreadyOnShip = playerShipDetail.equipmentSlots.find(
                (slot) => slot.playerEquipmentId === incomingPlayerEquipmentId
            );

            // Scenario C: Switching slots on the SAME ship (In-Ship Move / Swap)
            if (isAlreadyOnShip) {
                // This is for redundancy.
                // If the target equipment is already on the ship, and we are trying to move it to a new slot that is occupied
                // Swap.
                // Frankly speaking, I don't think should break at all. It should not be possible to move an equipment into an empty slot (front end should prevent it)
                // so theoretically, I don't need to implement an additional redundancy to check 
                // if the incomingPlayerEquipmentId is in the slot that is also the current target slot index.
                if (targetSlot && isOccupied) {
                    return await this.handleSwap(
                        userId,
                        playerShipDetail,
                        { targetSlotIndex, incomingPlayerEquipmentId },
                        tx
                    );
                }
            }

            const otherShipAssignment = await this.retrieveEquipmentAssignment(userId, incomingPlayerEquipmentId, tx)
            // Scenario D / D2: Cross-ship move (Assigned to a DIFFERENT ship)
            if (otherShipAssignment && otherShipAssignment.playerShipId !== targetPlayerShipId) {
                return await this.handleCrossShipTransfer(
                    userId,
                    playerShipDetail,
                    {
                        playerShipId: otherShipAssignment.playerShipId,
                        slotIndex: otherShipAssignment.slotIndex,
                    },
                    { targetSlotIndex, incomingPlayerEquipmentId },
                    tx
                );
            }
            // Scenario A / B: Standard Assignment from Inventory
            // Scenario A (target empty) & Scenario B (target occupied - displacement to inventory)
            return await this.handleAssignment(userId, playerShipDetail, { targetSlotIndex, incomingPlayerEquipmentId }, tx);
        }
        )
    }

    // ==========================================
    // SCENARIO HANDLERS
    // ==========================================

    /**
     * Scenarios A, B: Assigning a new piece of equipment from inventory or another ship.
     * Target slot is either empty (A), or occupied and returning to inventory (B).
     * Enforces: "No empty slots above an occupied slot." 
     * Overrides targetSlotIndex to the lowest available empty slot if necessary.
     */
    private async handleAssignment(
        userId: number,
        playerShipDetail: any,
        payload: any,
        tx: any,
    ) {
        const { targetSlotIndex, incomingPlayerEquipmentId } = payload;

        const occupiedSlots = playerShipDetail.equipmentSlots.filter(
            (slot: any) => slot.playerEquipmentId != null
        );

        // 1. Check if a slot row already exists for this index
        const targetSlot = playerShipDetail.equipmentSlots.find(
            (slot: any) => slot.slotIndex === targetSlotIndex
        );
        const isOccupied = targetSlot ? targetSlot.playerEquipmentId != null : false;
        console.log("Attempting direct assignment", targetSlotIndex, incomingPlayerEquipmentId)
        if (isOccupied) {
            // SCENARIO B: Occupied Slot -> UPDATE
            await tx
                .update(rosterEquipmentAssignments)
                .set({
                    playerEquipmentId: incomingPlayerEquipmentId,
                    updatedAt: new Date()
                })
                .where(
                    and(
                        eq(rosterEquipmentAssignments.userId, userId),
                        eq(rosterEquipmentAssignments.playerShipId, playerShipDetail.playerShipId),
                        eq(rosterEquipmentAssignments.slotIndex, targetSlotIndex)
                    )
                );
        } else {
            // SCENARIO A: Empty Slot. Enforce compact array by clamping to next available index.
            const nextAvailableSlotIndex = occupiedSlots.length;
            const effectiveIndex = Math.min(targetSlotIndex, nextAvailableSlotIndex);

            // Check if an actual row exists in PostgreSQL for this slotIndex
            const existingRow = await tx.query.rosterEquipmentAssignments.findFirst({
                where: and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, playerShipDetail.playerShipId),
                    eq(rosterEquipmentAssignments.slotIndex, effectiveIndex)
                )
            });

            const rowExists = Boolean(existingRow);
            // console.log("Scenario A is triggered.", rowExists, " effective index:", effectiveIndex)
            // console.log(playerShipDetail.equipmentSlots)
            if (rowExists) {
                await tx
                    .update(rosterEquipmentAssignments)
                    .set({
                        playerEquipmentId: incomingPlayerEquipmentId,
                        updatedAt: new Date()
                    })
                    .where(
                        and(
                            eq(rosterEquipmentAssignments.userId, userId),
                            eq(rosterEquipmentAssignments.playerShipId, playerShipDetail.playerShipId),
                            eq(rosterEquipmentAssignments.slotIndex, effectiveIndex)
                        )
                    );
            } else {
                await tx
                    .insert(rosterEquipmentAssignments)
                    .values({
                        userId: userId,
                        playerShipId: playerShipDetail.playerShipId,
                        slotIndex: effectiveIndex,
                        isEmpty: false,
                        playerEquipmentId: incomingPlayerEquipmentId,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    });
            }
        }

        return { type: "DIRECT", success: true };
    }


    /**
     * Scenarios C: Swapping equipment between slots
     * Handles the 3-step database update to bypass the playerEquipmentId uniqueIndex constraint.
     *  1. Nullify Eq A from Slot A
     *  2. Assign Eq B to Slot A
     *  3. Assign Eq A to Slot B
     */
    private async handleSwap(
        userId: number,
        shipState: any,
        payload: any,
        tx: any,
    ) {
        const { targetSlotIndex, incomingPlayerEquipmentId } = payload;

        // Find current slot index of the incoming item on this ship
        const sourceSlot = shipState.equipmentSlots.find(
            (slot: any) => slot.playerEquipmentId === incomingPlayerEquipmentId
        );
        const targetSlot = shipState.equipmentSlots.find(
            (slot: any) => slot.slotIndex === targetSlotIndex
        );

        const sourceEquipmentId = incomingPlayerEquipmentId;
        const targetEquipmentId = targetSlot.playerEquipmentId;

        // 1. Clear BOTH slots first so no item is attached to either slot
        await tx
            .update(rosterEquipmentAssignments)
            .set({ playerEquipmentId: null, updatedAt: new Date() })
            .where(
                and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, shipState.playerShipId),
                    inArray(rosterEquipmentAssignments.slotIndex, [sourceSlot.slotIndex, targetSlotIndex])
                )
            );

        // 2. Assign targetEquipmentId to sourceSlot
        await tx
            .update(rosterEquipmentAssignments)
            .set({ playerEquipmentId: targetEquipmentId, updatedAt: new Date() })
            .where(
                and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, shipState.playerShipId),
                    eq(rosterEquipmentAssignments.slotIndex, sourceSlot.slotIndex)
                )
            );

        // 3. Assign sourceEquipmentId to targetSlot
        await tx
            .update(rosterEquipmentAssignments)
            .set({ playerEquipmentId: sourceEquipmentId, updatedAt: new Date() })
            .where(
                and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, shipState.playerShipId),
                    eq(rosterEquipmentAssignments.slotIndex, targetSlotIndex)
                )
            );

        return { type: "SWAP", success: true };
    }

    /**
     * SCENARIO D / D2: Cross-Ship Transfer
     * Removes equipment from a source ship (compacting its remaining slots),
     * then assigns it to the target ship.
     */
    private async handleCrossShipTransfer(
        userId: number,
        targetShipDetail: any,
        sourceAssignment: { playerShipId: number; slotIndex: number },
        payload: EquipmentActionPayload,
        tx: any
    ) {
        const { targetSlotIndex, incomingPlayerEquipmentId } = payload;

        // Step 1: Unassign from source ship and compact its remaining equipment slots
        await this.handleUnassignAndCascade(
            userId,
            sourceAssignment.playerShipId,
            sourceAssignment.slotIndex,
            tx
        );

        // Step 2: Assign equipment to target ship (handles empty vs occupied slot logic)
        await this.handleAssignment(
            userId,
            targetShipDetail,
            { targetSlotIndex, incomingPlayerEquipmentId },
            tx
        );

        return { type: "CROSS SHIP", success: 'success' }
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

        // 1. Fetch current assignments for this ship
        const currentAssignments = await client.query.rosterEquipmentAssignments.findMany({
            where: and(
                eq(rosterEquipmentAssignments.userId, userId),
                eq(rosterEquipmentAssignments.playerShipId, targetShipId)
            ),
            orderBy: (table, { asc }) => [asc(table.slotIndex)],
        });

        // 2. Extract remaining active equipment IDs in order, excluding the target slot being unassigned
        const activeEquipmentIds = currentAssignments
            .filter(slot => slot.slotIndex !== targetSlotIndex)
            .map(slot => slot.playerEquipmentId)
            .filter((id): id is number => id !== null);

        // 3. Clear ALL slots on this ship first to release the uniqueIndex locks
        await client.update(rosterEquipmentAssignments)
            .set({ playerEquipmentId: null, updatedAt: new Date() })
            .where(
                and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, targetShipId)
                )
            );

        // 4. Re-assign remaining active equipment sequentially starting from slotIndex 0
        for (let i = 0; i < activeEquipmentIds.length; i++) {
            await client.update(rosterEquipmentAssignments)
                .set({
                    playerEquipmentId: activeEquipmentIds[i],
                    updatedAt: new Date()
                })
                .where(
                    and(
                        eq(rosterEquipmentAssignments.userId, userId),
                        eq(rosterEquipmentAssignments.playerShipId, targetShipId),
                        eq(rosterEquipmentAssignments.slotIndex, i)
                    )
                );
        }

        return { type: "UNASSIGN", success: true };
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
            .set({ playerEquipmentId: null })
            .where(
                and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, targetPlayerShipId)))

        return { type: "STRIP", success: true };
    }

    // ==========================================
    // GUARDS & VALIDATORS
    // ==========================================

    /**
     * GUARD: Ensures the equipment template's serviceYear is not more than 20 years 
     * newer than the ship template's launchYear.
     */
    private validateTechEraThreshold(shipLaunchYear: number, equipmentServiceYear: number): void {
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
    ): void {
        if (!allowedTypes || allowedTypes.length === 0) {
            throw new Error("This ship has no allowedTypes. This is not supposed to happen.");
        }

        if (!equipmentType || !allowedTypes.includes(equipmentType)) {
            throw new Error(`Equipment type '${equipmentType ?? "unknown"}' is not allowed on this ship.`);
        }
    }

    /**
     * GUARD: Ensures the slotIndex requested does not exceed ship base slots + extraSlotsAdded.
     */
    private validateSlotBounds(targetSlotIndex: number, totalSlots: number): void {
        if (targetSlotIndex > totalSlots)
            throw new Error(`Invalid slot index: ${targetSlotIndex}`)
    }

    private validateFactionEquipment(equipmentFaction: string, shipFaction: string): void {
        if (equipmentFaction != shipFaction) {
            if (equipmentFaction == "abyssal" && shipFaction == "normal") {
                throw new Error("Equipment incompatible! Friendly units cannot equip hostile-faction equipment!")
            }
            throw new Error("Equipment incompatible! Captured bosses can only equip hostile-faction equipment! ")
        }
    }

    public async processHangarExpansion(userId: number, targetPlayerShipId: number) {

        return await db.transaction(async (tx) => {
            //Grab ship from DB to verify ownership
            const playerShipDetail = await this.retrieveShipDetails(userId, targetPlayerShipId, tx)
            if (!playerShipDetail) {
                throw new Error("Player does not have that ship.");
            }

            //Grab the expansion rules
            const expansionRulesandCosts = getHangarExpansionRule(
                playerShipDetail.shipType,
                playerShipDetail.aircraftData.maxAircraftCount ?? 0);
            if (!expansionRulesandCosts) {
                throw new Error("Ship does not have a modifiable hangar.")
            }

            //Check to see if the costs can be paid
            const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(expansionRulesandCosts.costs, userId, tx)
            if (!hasEnough) {
                const missingStr = Object.entries(missing)
                    .map(([res, amt]) => `${res}: ${amt}`)
                    .join(", ");
                throw new Error(`Player ${userId} does not have enough resources for the hangar expansion. Missing: ${missingStr}`)
            }

            //Pay costs
            const payCosts = await this.playerResourceService.consumeMultipleResources(expansionRulesandCosts.costs, userId, tx)

            if (!payCosts) {
                throw new Error("Something went wrong. Costs could not be paid.")
            }

            //Expand hangar (roster maxAircraftCount)
            return await tx.update(rosterEntries)
                .set({
                    maxAircraftCount: playerShipDetail.aircraftData.maxAircraftCount + expansionRulesandCosts.planesGranted,
                    updatedAt: new Date()
                })
                .where(
                    and(
                        eq(rosterEntries.userId, userId),
                        eq(rosterEntries.playerShipId, playerShipDetail.playerShipId)
                    )
                )
        })
    }


    public async processAircraftReallocation(userId: number, targetPlayerShipId: number, slotAllocations: Record<number, number>) {
        return await db.transaction(async (tx) => {
            // 1. Grab ship from DB to verify ownership and check max slot capacity
            const playerShipDetail = await this.retrieveShipDetails(userId, targetPlayerShipId, tx);
            if (!playerShipDetail) {
                throw new Error("Player does not have that ship.");
            }

            const entries = Object.entries(slotAllocations);
            if (entries.length === 0) {
                return;
            }

            const maxAllowedSlots = playerShipDetail.equipmentSlots.length

            // 2. Validate all requested slot indexes against the ship's max capacity
            for (const [slotIndexStr] of entries) {
                const slotIndex = Number(slotIndexStr);
                if (isNaN(slotIndex) || slotIndex < 0 || slotIndex >= maxAllowedSlots) {
                    throw new Error(`Slot index ${slotIndex} exceeds ship's usable capacity of ${maxAllowedSlots}.`);
                }
            }

            // 3. Process each allocation
            for (const [slotIndexStr, planesAllocated] of entries) {
                const slotIndex = Number(slotIndexStr);

                // Check if a row exists in PostgreSQL for this slotIndex
                const existingRow = await tx.query.rosterEquipmentAssignments.findFirst({
                    where: and(
                        eq(rosterEquipmentAssignments.userId, userId),
                        eq(rosterEquipmentAssignments.playerShipId, targetPlayerShipId),
                        eq(rosterEquipmentAssignments.slotIndex, slotIndex)
                    )
                });

                if (existingRow) {
                    // Row exists: update planesAllocated regardless of value
                    await tx.update(rosterEquipmentAssignments)
                        .set({
                            planesAllocated,
                            updatedAt: new Date()
                        })
                        .where(
                            and(
                                eq(rosterEquipmentAssignments.userId, userId),
                                eq(rosterEquipmentAssignments.playerShipId, targetPlayerShipId),
                                eq(rosterEquipmentAssignments.slotIndex, slotIndex)
                            )
                        );
                } else if (planesAllocated > 0) {
                    // Row does NOT exist: only instantiate a new slot if allocation is > 0
                    await tx.insert(rosterEquipmentAssignments)
                        .values({
                            userId,
                            playerShipId: targetPlayerShipId,
                            slotIndex,
                            playerEquipmentId: null,
                            planesAllocated,
                            createdAt: new Date(),
                            updatedAt: new Date()
                        });
                }
                // If existingRow is false and planesAllocated <= 0, do nothing (skip instantiation)
            }
        });
    }

    //Process Limit break
    //Returns the changed rosterEntry
    public async processLimitBreak(userId: number, targetPlayerShipId: number, fodderPlayerShipId: number) {
        return await db.transaction(async (tx) => {
            // 1. Grab ship from DB to verify ownership and check if level is maxed.
            const targetPlayerShipDetail = await this.retrieveShipDetails(userId, targetPlayerShipId, tx);
            if (!targetPlayerShipDetail) {
                throw new Error("Player does not have target ship to limit break.");
            }

            const targetPlayerFodderShipDetail = await this.retrieveShipDetails(userId, fodderPlayerShipId, tx);
            if (!targetPlayerFodderShipDetail) {
                throw new Error("Player does not have fodder ship for limit break.");
            }
            // Check if fodder ship is a duplicate. Must be a duplicate.
            if (targetPlayerShipDetail.originalShipCode != targetPlayerFodderShipDetail.originalShipCode) {
                throw new Error("These ships are not a duplicate of each other.")
            }
            // currentLevel must be equal or greater than maxLevel.
            if (targetPlayerShipDetail.limitBreakData.currentLevel < targetPlayerShipDetail.limitBreakData.maxLevel) {
                throw new Error("The target ship is not at the required level to Limit Break")
            }

            const successfulConsumption = await this.consumeShip(tx, userId, fodderPlayerShipId)

            if (!successfulConsumption) {
                throw new Error("Failed to consume fodderShip.")
            }

            const baselineStats = await this.getBaselineShipStats(targetPlayerShipDetail.currentShipCode)
            const newLimitBreakCount = targetPlayerShipDetail.limitBreakData.limitBreakCount + 1;
            const newMaxHp =
                Math.round(baselineStats.baseMaxHp * (1 + 0.1 * newLimitBreakCount)) +
                (targetPlayerShipDetail.bonusCapHP ?? 0);

            return await tx.update(rosterEntries)
                .set({
                    level: 1,
                    maxLevel: targetPlayerShipDetail.limitBreakData.maxLevel + 10,
                    limitBreakCount: targetPlayerShipDetail.limitBreakData.limitBreakCount + 1,
                    currentExp: BigInt(0),
                    totalExp: BigInt(0),
                    updatedAt: new Date(),

                    maxHp: newMaxHp,
                    currentHp: newMaxHp,
                    currentFirepower: baselineStats.baseFirepower,
                    currentTorpedo: baselineStats.baseTorpedo,
                    currentAa: baselineStats.baseAa,
                    currentArmor: baselineStats.baseArmor,
                    currentEvasion: baselineStats.baseEvasion,
                    currentAsw: baselineStats.baseAsw,
                    currentLos: baselineStats.baseLos
                })
                .where(
                    and(
                        eq(rosterEntries.userId, userId),
                        eq(rosterEntries.playerShipId, targetPlayerShipId)
                    )
                )
                .returning()
        })
    }

    public async consumeShips(
        tx: any,
        userId: number,
        targetPlayerShipIds: number[],
        destroyEquipment: boolean = true
    ) {
        if (!targetPlayerShipIds || targetPlayerShipIds.length === 0) {
            return [];
        }

        const client = (tx ?? db) as typeof db;

        if (destroyEquipment) {
            // 1a. Query all mounted equipment across ALL target ships
            const mountedEquipment = await client
                .select({ equipmentId: rosterEquipmentAssignments.playerEquipmentId })
                .from(rosterEquipmentAssignments)
                .where(
                    and(
                        eq(rosterEquipmentAssignments.userId, userId),
                        inArray(rosterEquipmentAssignments.playerShipId, targetPlayerShipIds),
                        isNotNull(rosterEquipmentAssignments.playerEquipmentId)
                    )
                );

            const equipmentIds = mountedEquipment
                .map((row) => row.equipmentId)
                .filter((id): id is number => id !== null);

            // 1b. Delete equipment assignment links for all target ships
            await client
                .delete(rosterEquipmentAssignments)
                .where(
                    and(
                        eq(rosterEquipmentAssignments.userId, userId),
                        inArray(rosterEquipmentAssignments.playerShipId, targetPlayerShipIds)
                    )
                );

            // 1c. Permanently delete equipment items in batch
            if (equipmentIds.length > 0) {
                await client
                    .delete(playerEquipment)
                    .where(
                        and(
                            eq(playerEquipment.userId, userId),
                            inArray(playerEquipment.id, equipmentIds)
                        )
                    );
            }
        } else {
            // Simply unequip all items back to inventory
            await client
                .delete(rosterEquipmentAssignments)
                .where(
                    and(
                        eq(rosterEquipmentAssignments.userId, userId),
                        inArray(rosterEquipmentAssignments.playerShipId, targetPlayerShipIds)
                    )
                );
        }

        // 2. Delete all fodder ships from roster in one batch query
        return await client
            .delete(rosterEntries)
            .where(
                and(
                    eq(rosterEntries.userId, userId),
                    inArray(rosterEntries.playerShipId, targetPlayerShipIds)
                )
            )
            .returning();
    }
    // Single-item wrapper now delegates to the bulk helper
    public async consumeShip(
        tx: any,
        userId: number,
        targetPlayerShipId: number,
        destroyEquipment: boolean = true
    ) {
        const deleted = await this.consumeShips(tx, userId, [targetPlayerShipId], destroyEquipment);
        return deleted[0] ?? null;
    }

    //Process Modernize Request
    // Returns changed rosterEntry
    public async modernizeShip(
        userId: number,
        targetPlayerShipId: number,
        targetPlayerFodderShipIds: number[]
    ) {
        if (!targetPlayerFodderShipIds || targetPlayerFodderShipIds.length === 0) {
            throw new Error("No fodder ships selected for modernization.");
        }

        // Guard: Prevent target ship from consuming itself
        if (targetPlayerFodderShipIds.includes(targetPlayerShipId)) {
            throw new Error("Target ship cannot be used as its own fodder.");
        }
        console.log("targetId",targetPlayerShipId)

        const executeModernization = async (transactionTx: any) => {
            // 1. Check target ship ownership
            const targetPlayerShipDetail = await this.retrieveShipDetails(userId, targetPlayerShipId, transactionTx);
            if (!targetPlayerShipDetail) {
                throw new Error("Player does not have target ship to modernize.");
            }
            // Query shipTemplate separately using shipTemplateCode
            const [shipTemplate] = await transactionTx
                .select()
                .from(shipTemplates)
                .where(eq(shipTemplates.code, targetPlayerShipDetail.currentShipCode));

            if (!shipTemplate) {
                throw new Error(`Ship template '${targetPlayerShipDetail.currentShipCode}' not found.`);
            }
            
            // 2. Get modernization values (validates user ownership of fodder ships)
            const statIncreases = await this.getModernizationValues(
                transactionTx,
                userId,
                targetPlayerFodderShipIds
            );
            console.log("statIncreases", statIncreases)
            if (statIncreases.length === 0) {
                throw new Error("Selected fodder ships provided no stats or could not be found.");
            }

            // 3. Consume fodder ships in batch
            //await this.consumeShips(transactionTx, userId, targetPlayerFodderShipIds, true);

            /*
            * =========================================================================================
            * WHY WE USE ATOMIC SQL INCREMENTS (`sql`${column} +${amount}`) INSTEAD OF JAVASCRIPT:
            * =========================================================================================
            *
            * 1. CONCURRENCY & RACE CONDITION PREVENTION ("LOST UPDATES"):
            *    Performing addition in JavaScript requires a Read-Modify-Write cycle:
            *      a) Fetch current stat from DB into JS memory (e.g., currentFirepower = 10)
            *      b) Add stat yield in JS (10 + 5 = 15)
            *      c) Persist 15 back to the DB
            *
            *    If two requests hit the server simultaneously for the same target ship:
            *      - Request A reads 10, calculates 10 + 5 = 15.
            *      - Request B reads 10, calculates 10 + 3 = 13.
            *      - Request A writes 15.
            *      - Request B writes 13 (overwriting Request A).
            *      - Result: Firepower is 13 instead of 18 (Request A's stat yield is permanently lost).
            *
            *    Executing the math directly in SQL (`current_firepower = current_firepower + $1`)
            *    leverages row-level database locks. Postgres/MySQL forces operations to execute
            *    sequentially on the live row value at write-time (10 -> 15 -> 18).
            *
            * 2. SECURITY & PARAMETERIZATION SAFETY:
            *    Using Drizzle's tagged template literal `sql`...`` does NOT perform raw string 
            *    concatenation and is completely safe from SQL Injection:
            *      - ${column} references statically typed schema objects from `statColumnMapping`
            *        (preventing dynamic column tampering or unauthorized field access).
            *      - ${amount} is automatically isolated as a parameterized bind variable ($1, $2...) 
            *        by the database driver, stripping any potential execution capabilities.
            *
            * 3. DATA INTEGRITY & ISOLATION:
            *    Guarantees strict ACID compliance by evaluating stat totals against the exact state 
            *    of the record when the transaction acquires its write-lock, preventing dirty reads.
            * =========================================================================================
            */
            // 4. Construct update payload dynamically using BASE_STAT_KEYS
            const updatePayload: Record<string, any> = {
                updatedAt: new Date(),
            };
            const lbFactor = 1 + (0.1 * (targetPlayerShipDetail.limitBreakData.limitBreakCount ?? 0));

            for (const { stats, amount } of statIncreases) {
                if (amount <= 0) continue;

                const statKey = stats as BaseStatKey;
                const capKey = STAT_CAP_KEYS[statKey];
                const currentKey = STAT_CURRENT_KEY[statKey];

                // Resolve rosterEntries property ('hp' maps to 'bonusCapHP', rest map to 'current<Stat>')
                const rosterProperty = (
                    statKey === 'hp'
                        ? 'bonusCapHP'
                        : currentKey //`current${statKey.charAt(0).toUpperCase()}${statKey.slice(1)}`
                ) as keyof typeof rosterEntries.$inferSelect;

                const column = rosterEntries[rosterProperty];
                const maxCap = capKey === 'maxBonusCapHP' 
                    ? (shipTemplate[capKey] ?? 0) 
                    : (shipTemplate[capKey] ?? 0) * lbFactor;

                if (column && typeof maxCap === 'number') {
                    const clampedExpr = sql`LEAST(${maxCap}, ${column} + ${amount})`;
                    updatePayload[rosterProperty] = clampedExpr;

                    if (statKey === 'hp') {
                        const scaledBaseMaxHp = Math.round((shipTemplate.maxHp ?? 0) * lbFactor);
                        updatePayload.maxHp = sql`${scaledBaseMaxHp} + ${clampedExpr}`;
                    }
                }
            }
            // 5. Update rosterEntry and return updated ship
            const [updatedShip] = await transactionTx
                .update(rosterEntries)
                .set(updatePayload)
                .where(
                    and(
                        eq(rosterEntries.userId, userId),
                        eq(rosterEntries.playerShipId, targetPlayerShipId)
                    )
                )
                .returning();
            console.log("updatedShip", updatedShip)
            return updatedShip;
        };

        return await db.transaction(executeModernization);
    }

    public async getModernizationValues(
        tx: any,
        userId: number,
        targetPlayerShipIds: number[]
    ): Promise<ModernizationStats[]> {
        // 1. Guard against empty ID array to avoid Drizzle inArray runtime errors
        if (!targetPlayerShipIds || targetPlayerShipIds.length === 0) {
            return [];
        }

        const client = (tx ?? db) as typeof db;

        // 2. Query all valid fodder ships owned by the user in a single batch
        const fodderShips = await client.query.rosterEntries.findMany({
            where: (roster, { and, eq, inArray }) =>
                and(
                    eq(roster.userId, userId),
                    inArray(roster.playerShipId, targetPlayerShipIds)
                ),
            with: {
                shipTemplate: {
                    columns: {
                        shipType: true
                    }
                }
            },
        });

        if (fodderShips.length === 0) {
            return [];
        }
        // Map DB records to the pure helper input format
        return calculateBulkModernization(
            fodderShips.map((ship) => ({
                shipType: ship.shipTemplate.shipType,
                level: ship.level,
            }))
        );
    }


}