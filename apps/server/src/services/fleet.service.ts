
import {
    fleets,
    fleetMembers,
    rosterEntries,
    playerAccountCaps
} from '../db/schema';
import { eq, max, and, sql, inArray, notInArray, asc } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client
import { PlayerRoster } from '@deephorizon/shared'
import { PlayerRosterService } from './player-roster.service';

//Move this into shared later, do the same for the one in player-fleet.routes.ts
// export interface FleetModificationPayload {
//     targetFleetId: number;       // Fleet receiving the moving ship
//     movingShipId: number;        // Ship being moved
//     toSlotIndex: number;         // Slot index in target fleet (0-5)

//     // Optional fields for swaps or existing slot moves
//     fromSlotIndex?: number;      // Original slot index (0-5)
//     swappingShipId?: number;     // Ship currently sitting in toSlotIndex (if slot is occupied)}
// }

// interface UpdateFleetMembersInput {
//     userId: number;
//     fleetId: number;
//     /**
//      * Array of rosterEntryIds in the exact order desired for slots 0..5.
//      * Nulls represent empty slots (which will be filtered out during compaction).
//      * Example: [12, 45, null, 89, null, null] -> Assigned to slots 0, 1, 2 sequentially.
//      */
//     assignedRosterEntryIds: (number | null)[];
// }

export class PlayerFleetService {
    constructor(private playerRosterService: PlayerRosterService) { }

    public async renameFleet(userId: number, fleedId: number, newFleetName: string) {
        try {
            const result = await db
                .update(fleets)
                .set({ name: newFleetName })
                .where(
                    and(
                        eq(fleets.id, fleedId),
                        eq(fleets.userId, userId)
                    )
                )
                .returning({ id: fleets.id });

            return result.length > 0;
        } catch (error) {
            return false;
        }
    }

    public async unlockNextFleet(userId: number, customName?: string) {
        return await db.transaction(async (tx) => {
            // 1. Query the player's account caps to get their soft limit
            const [caps, [fleetCountResult]] = await Promise.all([
                tx
                    .select({
                        baseCap: playerAccountCaps.activeFleetBaseCapacity,
                        bonusCap: playerAccountCaps.activeFleetBonusCapacity,
                    })
                    .from(playerAccountCaps)
                    .where(eq(playerAccountCaps.userId, userId))
                    .then((res) => res[0]),

                tx
                    .select({ count: sql<number>`count(*)::int` })
                    .from(fleets)
                    .where(eq(fleets.userId, userId)),
            ]);

            if (!caps) {
                throw new Error("Player account caps record not found.");
            }

            const playerSoftCap = caps.baseCap + caps.bonusCap;
            const effectiveLimit = Math.min(playerSoftCap, 10); // Hard cap strictly 10
            const currentCount = fleetCountResult?.count || 0;

            // 2. Validate current fleet count against effective limit
            if (currentCount >= effectiveLimit) {
                throw new Error(
                    `Cannot unlock a new fleet. Current capacity limit reached (${effectiveLimit}/${effectiveLimit}).`
                );
            }

            // 3. Since fleets are strictly sequential, next fleet is currentCount + 1
            const nextFleetNumber = currentCount + 1;
            const fleetName = customName || `Fleet ${nextFleetNumber}`;

            // 4. Insert the new active fleet
            const [newFleet] = await tx
                .insert(fleets)
                .values({
                    userId,
                    fleetNumber: nextFleetNumber,
                    name: fleetName,
                    isLocked: false,
                })
                .returning();

            return {
                ...newFleet,
                slots: Array(6).fill(null), // Empty 6-element slot structure for UI
            };
        });
    }

    public async retrieveFleets(userId: number) {
        const userFleets = await db.query.fleets.findMany({
            where: eq(fleets.userId, userId),
            orderBy: [asc(fleets.fleetNumber)],
            with: {
                members: {
                    orderBy: [asc(fleetMembers.slotIndex)],
                    with: {
                        rosterEntry: {
                            with: {
                                shipTemplate: true, // or shipTemplates, matching your schema relation key
                            },
                        },
                    },
                },
            },
        });
        return userFleets.map((fleet) => {
            // Pre-fill a 6-slot array with nulls
            const slots: Array<(typeof rosterEntries.$inferSelect & { name?: string, originalShipCode?: string}) | null> = Array(6).fill(null);

            // Map existing members into their respective zero-indexed slots
            for (const member of fleet.members) {
                if (member.slotIndex >= 0 && member.slotIndex < 6 && member.rosterEntry) {
                    const { shipTemplate, ...entryData } = member.rosterEntry;

                    slots[member.slotIndex] = {
                        ...entryData,
                        // Flatten the template name onto the slot object (or fall back if undefined)
                        name: shipTemplate?.name,
                        originalShipCode: shipTemplate?.originalShipCode
                    };
                }
            }

            return {
                id: fleet.id,
                fleetNumber: fleet.fleetNumber,
                name: fleet.name,
                isLocked: fleet.isLocked,
                createdAt: fleet.createdAt,
                updatedAt: fleet.updatedAt,
                slots, // Array of length 6: [RosterEntry, RosterEntry, null, null, null, null]
            };
        });
    }

    // public async getUserRosterWithTemplates(userId: number) {
    // const rawRoster = await db.query.rosterEntries.findMany({
    //     where: eq(rosterEntries.userId, userId),
    //     orderBy: [asc(rosterEntries.playerShipId)],
    //     with: {
    //         // Assumes your relation is named 'shipTemplate' or 'template'
    //         shipTemplate: {
    //             columns: {
    //                 name: true,
    //                 nationality: true,
    //                 shipType: true,
    //                 launchYear: true,
    //                 speed: true,
    //                 totalFuel: true,
    //                 totalAmmo: true,
    //                 rarity: true,
    //                 slotCount: true,
    //                 maxBonusCapHP: true,
    //                 capFirepower: true,
    //                 capTorpedo: true,
    //                 capAA: true,
    //                 capArmor: true,
    //                 capEvasion: true,
    //                 capASW: true,
    //                 capLOS: true,
    //                 capLuck: true,
    //             }
    //         },
    //         equipmentAssignments: {
    //             columns: {
    //                 slotIndex: true,
    //                 planesAllocated: true,
    //             },
    //             with: {
    //                 equipmentInstance: {
    //                     columns: {
    //                         id: true,
    //                         equipmentTemplateCode: true,
    //                         upgradeLevel: true,
    //                         isLocked: true,
    //                     },
    //                     with: {
    //                         template: {
    //                             columns: {
    //                                 name: true,
    //                                 baseStats: true,
    //                                 statMilestones: true,
    //                                 statMultiplierPerLevel: true,
    //                             }
    //                         }
    //                     }
    //                 }
    //             }
    //         },
    //         fleetMember: {
    //             columns: {}, // Don't leak fleet_members PK or internal columns
    //             with: {
    //                 fleet: {
    //                     columns: {
    //                         fleetNumber: true, // Pull only fleetNumber
    //                     },
    //                 },
    //             },
    //         },
    //     },
    // });

    // // Flatten the template fields into the root roster object
    // return rawRoster.map(({ shipTemplate, fleetMember, equipmentAssignments, ...entry }) => ({
    //     ...shipTemplate,
    //     ...entry, // Entry fields override template fields (e.g. entry.id over template.id)
    //     assignedFleetNumber: fleetMember?.fleet?.fleetNumber ?? null,

    //     equipment: equipmentAssignments.map(assignment => ({
    //             slotIndex: assignment.slotIndex,
    //             planesAllocated: assignment.planesAllocated,
    //             id: assignment.equipmentInstance?.id ?? null,
    //             code: assignment.equipmentInstance?.equipmentTemplateCode ?? null,
    //             upgradeLevel: assignment.equipmentInstance?.upgradeLevel ?? null,
    //             isLocked: assignment.equipmentInstance?.isLocked ?? false,
    //             template: assignment.equipmentInstance?.template ?? null,
    //         }))
    // }));
    //}
    public async retrieveFleetOrganizerData(userId: number) {
        const [fleetsData, userRoster] = await Promise.all([
            this.retrieveFleets(userId),
            this.playerRosterService.getPlayerDetailedShipRoster(userId),
        ]);
        console.log("Fleet Data:")
        console.log(fleetsData, { depth: null })

        //console.log(userRoster,{ depth: null })
        return {
            fleets: fleetsData,
            roster: userRoster ?? [],
        };
    }

    public async getPlayerAvailableFleetSlots(userId: number) {
        const playerCaps = await db.query.playerAccountCaps.findFirst({
            where: eq(playerAccountCaps.userId, userId),
        });
        if (playerCaps == undefined) {
            return 0;
        }

        const allowedFleets = Math.min(playerCaps.activeFleetBaseCapacity + playerCaps.activeFleetBonusCapacity, 10);

        return allowedFleets;
    }

    /**
     * Master Controller for modifying fleet assignments.
     * 
     * ARCHITECTURE: "Static Slots" / No-Delete Model
     * This system treats `fleetMembers` database rows as fixed "chairs" (Slot 0, Slot 1, etc.) 
     * associated with a specific fleet. We strictly avoid deleting rows or modifying the `slotIndex`. 
     * Instead, fleet movements are handled entirely by updating the `rosterEntryId` 
     * sitting in the chair.
     * 
     * === SCENARIO MAPPING ===
     * 
     * --- Insertions & Moves (`assignToEmptySlot`) ---
     * - Scenario A: Ship added to a brand new fleet. 
     *      (Handled in `modifyFleetMember` by creating the fleet record, then routing to `assignToEmptySlot`).
     * - Scenario B: Bench ship added to an existing fleet into an empty slot.
     * - Scenario C: Bench ship added to a wholly vacant existing fleet.
     * - Scenario F: Assigned ship moved into an empty slot. 
     *      (Vacates the old chair and triggers `compactFleetSlots` on the source fleet to fix the gap).
     * 
     * --- Swaps & Replacements (`swapShips`) ---
     * - Scenario D: Assigned ship added to an occupied slot in the SAME fleet.
     * - Scenario E: Assigned ship added to an occupied slot in a DIFFERENT fleet.
     *      (Both D & E are handled identically by trading the `rosterEntryId`s of the two chairs.
     *      If a Bench ship takes an occupied slot, it implicitly replaces the occupant, leaving the 
     *      evicted ship without a chair/on the bench).
     * 
     * --- Removals & Guards (`unassignFleetMember`) ---
     * - Scenario G: Assigned ship unassigned (not the last slot). 
     *      (Chair is nulled; triggers `compactFleetSlots` to shift remaining occupants left, removing the gap).
     * - Scenario H: Assigned ship unassigned, but it is the ONLY ship in Fleet 1. 
     *      (Blocked by `validateFlagshipRule`).
     * - Scenario I: Assigned ship unassigned, and it is the ONLY ship in a fleet other than Fleet 1. 
     *      (Chair is nulled; fleet remains in DB as an empty shell, preparing it for Scenario C later).
     */
    public async modifyFleetMember(userId: number, payload: any) {
        // targetFleetNumber is required if targeting a fleet that might not exist yet
        let { targetFleetId, movingShipId, toSlotIndex, targetFleetNumber } = payload;

        return await db.transaction(async (tx) => {
            // 1. Resolve moving ship and its current assignment
            const movingShip = await tx.query.rosterEntries.findFirst({
                where: and(eq(rosterEntries.playerShipId, movingShipId), eq(rosterEntries.userId, userId)),
            });
            if (!movingShip) throw new Error("Ship to move not found.");
            const movingAssignment = await tx.query.fleetMembers.findFirst({
                where: eq(fleetMembers.rosterEntryId, movingShip.id),
            });
            console.log(`DEBUG: ${movingAssignment?.rosterEntryId}, ${movingShip.id}`);
            // 2. Resolve target fleet (Scenario A: Brand New Fleet check)
            let targetFleet = null;
            if (targetFleetId) {
                targetFleet = await tx.query.fleets.findFirst({
                    where: and(eq(fleets.id, targetFleetId), eq(fleets.userId, userId)),
                });
            }

            if (!targetFleet) {
                // Scenario A: Fleet doesn't exist. Create it on the fly.
                if (!targetFleetNumber) throw new Error("targetFleetNumber is required to create a new fleet.");

                const [newFleet] = await tx.insert(fleets).values({
                    userId,
                    fleetNumber: targetFleetNumber,
                    name: `Fleet ${targetFleetNumber}`, //This should theoretically always start at 1. 
                    isLocked: false,
                }).returning();

                targetFleetId = newFleet.id;
            }

            // 3. Resolve target slot occupant
            const targetSlotOccupant = await tx.query.fleetMembers.findFirst({
                where: and(
                    eq(fleetMembers.fleetId, targetFleetId),
                    eq(fleetMembers.slotIndex, toSlotIndex)
                ),
            });

            const isOccupied = targetSlotOccupant && targetSlotOccupant.rosterEntryId !== null;

            // 4. Route to the correct action
            if (isOccupied) {
                // Scenarios D & E (Swap)
                return await this.swapShips(tx, movingShip.id, movingAssignment, targetSlotOccupant);
            } else {
                // Scenarios B, C, F (Move or Assign)
                return await this.assignToEmptySlot(tx, userId, targetFleetId, toSlotIndex, movingShip.id, movingAssignment, targetSlotOccupant);
            }
        });
    }

    public async unassignFleetMember(userId: number, fleetId: number, rosterEntryIdToRemove: number) {
        // Scenarios G, H, I: Unassigning a ship entirely
        return await db.transaction(async (tx) => {
            // Scenario H: Flagship Guard
            await this.validateFlagshipRule(tx, fleetId);

            const targetSlot = await tx.query.fleetMembers.findFirst({
                where: eq(fleetMembers.rosterEntryId, rosterEntryIdToRemove)
            });

            if (!targetSlot || targetSlot.fleetId !== fleetId) {
                throw new Error("Specified member was not found in this fleet.");
            }

            // Vacate the chair
            await tx.update(fleetMembers)
                .set({ rosterEntryId: null })
                .where(eq(fleetMembers.id, targetSlot.id));

            // Scenario G: Compact the fleet to remove the gap
            await this.compactFleetSlots(tx, fleetId);

            return { success: true, removedRosterEntryId: rosterEntryIdToRemove };
        });
    }

    // --- HELPER FUNCTIONS ---

    /**
     * Scenarios D & E: Auto-Swap
     * We just trade the rosterEntryIds between the two chairs. No gaps are created, 
     * so no compaction or Flagship validation is needed (fleet sizes stay the same).
     */
    private async swapShips(tx: any, movingShipId: number, movingAssignment: any, targetSlotOccupant: any) {
        console.log("Swapping ships", movingAssignment, targetSlotOccupant)

        const evictedShipId = targetSlotOccupant.rosterEntryId;
        // 1. Build list of valid fleetMember IDs to clear, safely skipping undefined movingAssignment
        const slotIdsToClear = [targetSlotOccupant.id, movingAssignment?.id].filter(
            (id): id is number => id !== undefined
        );

        // Temporarily clear slots to bypass unique constraint
        await tx.update(fleetMembers)
            .set({ rosterEntryId: null })
            .where(inArray(fleetMembers.id, slotIdsToClear));
        // 2. Place the moving ship into the target slot
        await tx.update(fleetMembers)
            .set({ rosterEntryId: movingShipId })
            .where(eq(fleetMembers.id, targetSlotOccupant.id));

        // 3. Place the evicted ship into the moving ship's old slot
        if (movingAssignment) {
            await tx.update(fleetMembers)
                .set({ rosterEntryId: evictedShipId })
                .where(eq(fleetMembers.id, movingAssignment.id));
        }

        // (If movingAssignment is null, the incoming ship came from the bench. The evicted ship is now implicitly on the bench).
        return { type: "SWAP", success: true };
    }

    /**
     * Scenarios B, C, F: Move into an empty slot.
     */
    private async assignToEmptySlot(tx: any, userId: number, targetFleetId: number, toSlotIndex: number, movingShipId: number, movingAssignment: any, targetSlotRow: any) {

        // Scenario F Guard: If leaving an old fleet, ensure we aren't breaking Fleet 1
        if (movingAssignment && movingAssignment.fleetId !== targetFleetId) {
            await this.validateFlagshipRule(tx, movingAssignment.fleetId);
        }


        // Clean up the source fleet if the ship moved from somewhere else
        if (movingAssignment) {
            // Vacate old chair
            await tx.update(fleetMembers)
                .set({ rosterEntryId: null })
                .where(eq(fleetMembers.id, movingAssignment.id));

            // Compact the old fleet to fix the gap
            if (movingAssignment.fleetId !== targetFleetId) {
                await this.compactFleetSlots(tx, movingAssignment.fleetId);
            }
        }

        // Put the moving ship into the target slot
        if (targetSlotRow) {
            // Chair exists but is empty
            await tx.update(fleetMembers)
                .set({ rosterEntryId: movingShipId })
                .where(eq(fleetMembers.id, targetSlotRow.id));
        } else {
            // Need to build a new chair
            await tx.insert(fleetMembers).values({
                fleetId: targetFleetId,
                rosterEntryId: movingShipId,
                slotIndex: toSlotIndex,
            });
        }

        // Compact the target fleet. 
        // (This mathematically forces "No Gaps", meaning even if the user tried to insert 
        // into Slot 4 of an empty fleet, this will instantly slide them over to Slot 0).
        await this.compactFleetSlots(tx, targetFleetId);

        return { type: "MOVE_OR_ASSIGN", success: true };
    }

    /**
     * The Universal Gap Fixer
     * Extracts all active ships, ignores the nulls, and re-seats everyone strictly from left to right.
     */
    private async compactFleetSlots(tx: any, fleetId: number) {
        const slots = await tx.query.fleetMembers.findMany({
            where: eq(fleetMembers.fleetId, fleetId),
            orderBy: (members: any, { asc }: any) => [asc(members.slotIndex)],
        });

        // Extract active occupants in exact order
        const activeShipIds = slots
            .map((s: any) => s.rosterEntryId)
            .filter((id: any) => id !== null);

        // Reassign chairs strictly from left to right. Extra chairs become null.
        for (let i = 0; i < slots.length; i++) {
            const expectedShipId = i < activeShipIds.length ? activeShipIds[i] : null;

            if (slots[i].rosterEntryId !== expectedShipId) {
                await tx.update(fleetMembers)
                    .set({ rosterEntryId: expectedShipId })
                    .where(eq(fleetMembers.id, slots[i].id));
            }
        }
    }

    /**
     * Scenario H & I: Flagship Guard
     */
    private async validateFlagshipRule(tx: any, fleetId: number) {
        const fleet = await tx.query.fleets.findFirst({
            where: eq(fleets.id, fleetId)
        });

        if (fleet && fleet.fleetNumber === 1) {
            const fleet1Members = await tx.query.fleetMembers.findMany({
                where: eq(fleetMembers.fleetId, fleetId),
            });

            // Count how many ships are currently in chairs
            const activeMembersCount = fleet1Members.filter((m: any) => m.rosterEntryId !== null).length;

            if (activeMembersCount <= 1) {
                throw new Error("Cannot remove the last ship out of Fleet 1. Fleet 1 must retain at least one flagship.");
            }
        }
    }
}
