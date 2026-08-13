
import {
    fleets,
    fleetMembers,
    rosterEntries,
    playerAccountCaps
} from '../db/schema';
import { eq, max, and, sql, inArray, notInArray, asc } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client
import { PlayerRoster } from '@deephorizon/shared'

//Move this into shared later, do the same for the one in player-fleet.routes.ts
export interface FleetModificationPayload {
    targetFleetId: number;       // Fleet receiving the moving ship
    movingShipId: number;        // Ship being moved
    toSlotIndex: number;         // Slot index in target fleet (0-5)

    // Optional fields for swaps or existing slot moves
    fromSlotIndex?: number;      // Original slot index (0-5)
    swappingShipId?: number;     // Ship currently sitting in toSlotIndex (if slot is occupied)}
}

interface UpdateFleetMembersInput {
    userId: number;
    fleetId: number;
    /**
     * Array of rosterEntryIds in the exact order desired for slots 0..5.
     * Nulls represent empty slots (which will be filtered out during compaction).
     * Example: [12, 45, null, 89, null, null] -> Assigned to slots 0, 1, 2 sequentially.
     */
    assignedRosterEntryIds: (number | null)[];
}

export class PlayerFleetService {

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
    /**
     * Compacts slots in a fleet to guarantee contiguous indexing (0, 1, 2...).
     */
    private async compactFleetSlots(tx: any, fleetId: number) {
        const remainingMembers = await tx.query.fleetMembers.findMany({
            where: eq(fleetMembers.fleetId, fleetId),
            orderBy: (members: { slotIndex: any; }, { asc }: any) => [asc(members.slotIndex)],
        });

        for (let i = 0; i < remainingMembers.length; i++) {
            if (remainingMembers[i].slotIndex !== i) {
                await tx
                    .update(fleetMembers)
                    .set({ slotIndex: i })
                    .where(eq(fleetMembers.id, remainingMembers[i].id));
            }
        }
    }

    /**
     * Case 1: Unassigned Roster Ship -> Fleet Slot.
     * Overwrites existing slot occupant in-place if present; inserts new record if empty.
     */
    private async assignRosterShip(
        tx: any,
        rosterEntryId: number,
        targetFleetId: number,
        toSlotIndex: number
    ) {
        const occupant = await tx.query.fleetMembers.findFirst({
            where: and(
                eq(fleetMembers.fleetId, targetFleetId),
                eq(fleetMembers.slotIndex, toSlotIndex)
            ),
        });

        if (occupant) {
            await tx
                .update(fleetMembers)
                .set({ rosterEntryId })
                .where(eq(fleetMembers.id, occupant.id));
        } else {
            await tx.insert(fleetMembers).values({
                fleetId: targetFleetId,
                rosterEntryId,
                slotIndex: toSlotIndex,
            });
        }

        return { type: "ASSIGN_ROSTER", success: true };
    }

    /**
     * Case 2: Move Assigned Ship -> Target Slot.
     * Updates the existing fleetMember record directly to the new fleet and slot.
     */
    private async moveAssignedShip(
        tx: any,
        movingAssignment: { id: number; fleetId: number; slotIndex: number },
        targetFleetId: number,
        toSlotIndex: number
    ) {
        const sourceFleetId = movingAssignment.fleetId;
        // 1. Move the target ship
        await tx
            .update(fleetMembers)
            .set({
                fleetId: targetFleetId,
                slotIndex: toSlotIndex,
            })
            .where(eq(fleetMembers.id, movingAssignment.id));
        // 2. Compact source fleet if the ship moved to a different fleet
        if (sourceFleetId !== targetFleetId) {
            await this.compactFleetSlots(tx, sourceFleetId);
        }

        return { type: "MOVE", success: true };
    }

    /**
     * Case 3: Swap Two Assigned Ships.
     * Updates both existing fleetMember records to exchange their fleetId and slotIndex.
     */
    private async swapShips(
        tx: any,
        movingAssignment: { id: number; fleetId: number; slotIndex: number },
        swappingAssignment: { id: number; fleetId: number; slotIndex: number },
        targetFleetId: number,
        toSlotIndex: number
    ) {
        await tx
            .update(fleetMembers)
            .set({
                fleetId: targetFleetId,
                slotIndex: toSlotIndex,
            })
            .where(eq(fleetMembers.id, movingAssignment.id));

        await tx
            .update(fleetMembers)
            .set({
                fleetId: movingAssignment.fleetId,
                slotIndex: movingAssignment.slotIndex,
            })
            .where(eq(fleetMembers.id, swappingAssignment.id));

        return { type: "SWAP", success: true };
    }

    /**
     * Flagship Validation Guard.
     */
    private async validateFleet1FlagshipRule(
        tx: any,
        userId: number,
        movingFleetId: number,
        targetFleetId: number
    ) {
        if (movingFleetId === targetFleetId) return;

        const fleet1 = await tx.query.fleets.findFirst({
            where: and(
                eq(fleets.userId, userId),
                eq(fleets.fleetNumber, 1)
            ),
        });

        if (fleet1 && movingFleetId === fleet1.id) {
            const fleet1Members = await tx.query.fleetMembers.findMany({
                where: eq(fleetMembers.fleetId, fleet1.id),
            });

            if (fleet1Members.length <= 1) {
                throw new Error(
                    "Cannot move the last ship out of Fleet 1. Fleet 1 must retain at least one flagship."
                );
            }
        }
    }

    // --- MAIN CONTROLLER / SERVICE ENTRY POINT ---

    public async modifyFleetMember(userId: number, payload: FleetModificationPayload) {
        const { targetFleetId, movingShipId, toSlotIndex, swappingShipId } = payload;

        return await db.transaction(async (tx) => {
            // 1. Verify target fleet ownership
            const targetFleet = await tx.query.fleets.findFirst({
                where: and(
                    eq(fleets.id, targetFleetId),
                    eq(fleets.userId, userId)
                ),
            });
            if (!targetFleet) throw new Error("Target fleet not found or unauthorized.");

            // 2. Resolve moving ship
            const movingShip = await tx.query.rosterEntries.findFirst({
                where: and(
                    eq(rosterEntries.playerShipId, movingShipId),
                    eq(rosterEntries.userId, userId)
                ),
            });
            if (!movingShip) throw new Error("Ship to move not found.");

            const movingAssignment = await tx.query.fleetMembers.findFirst({
                where: eq(fleetMembers.rosterEntryId, movingShip.id),
            });

            // 3. Flagship validation rule
            if (movingAssignment) {
                await this.validateFleet1FlagshipRule(
                    tx,
                    userId,
                    movingAssignment.fleetId,
                    targetFleetId
                );
            }

            // 4. Case A: Explicit Swap
            if (swappingShipId) {
                const swappingShip = await tx.query.rosterEntries.findFirst({
                    where: and(
                        eq(rosterEntries.playerShipId, swappingShipId),
                        eq(rosterEntries.userId, userId)
                    ),
                });
                if (!swappingShip) throw new Error("Target swapping ship not found.");

                const swappingAssignment = await tx.query.fleetMembers.findFirst({
                    where: eq(fleetMembers.rosterEntryId, swappingShip.id),
                });
                if (!swappingAssignment) throw new Error("Swapping ship must be assigned to perform a swap.");
                if (!movingAssignment) throw new Error("Moving ship must be assigned to perform a swap.");

                return await this.swapShips(
                    tx,
                    movingAssignment,
                    swappingAssignment,
                    targetFleetId,
                    toSlotIndex
                );
            }

            // 5. Case B: Unassigned Roster -> Fleet
            if (!movingAssignment) {
                return await this.assignRosterShip(
                    tx,
                    movingShip.id,
                    targetFleetId,
                    toSlotIndex
                );
            }

            // 6. Case C: Direct Move for assigned ship
            return await this.moveAssignedShip(
                tx,
                movingAssignment,
                targetFleetId,
                toSlotIndex
            );
        });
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
            const slots: Array<(typeof rosterEntries.$inferSelect & { name?: string }) | null> = Array(6).fill(null);

            // Map existing members into their respective zero-indexed slots
            for (const member of fleet.members) {
                if (member.slotIndex >= 0 && member.slotIndex < 6 && member.rosterEntry) {
                    const { shipTemplate, ...entryData } = member.rosterEntry;

                    slots[member.slotIndex] = {
                        ...entryData,
                        // Flatten the template name onto the slot object (or fall back if undefined)
                        name: shipTemplate?.name,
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

    public async getUserRosterWithTemplates(userId: number) {
        const rawRoster = await db.query.rosterEntries.findMany({
            where: eq(rosterEntries.userId, userId),
            orderBy: [asc(rosterEntries.playerShipId)],
            with: {
                // Assumes your relation is named 'shipTemplate' or 'template'
                shipTemplate: {
                    columns: {
                        shipType: true,
                        name: true,
                        rarity: true,
                        speed: true,
                        nationality: true,
                        launchYear: true,
                    }
                },
                fleetMember: {
                    columns: {}, // Don't leak fleet_members PK or internal columns
                    with: {
                        fleet: {
                            columns: {
                                fleetNumber: true, // Pull only fleetNumber
                            },
                        },
                    },
                },
            },
        });

        // Flatten the template fields into the root roster object
        return rawRoster.map(({ shipTemplate, fleetMember, ...entry }) => ({
            ...shipTemplate,
            ...entry, // Entry fields override template fields (e.g. entry.id over template.id)
            assignedFleetNumber: fleetMember?.fleet?.fleetNumber ?? null,
        }));
    }
    public async retrieveFleetOrganizerData(userId: number) {
        const [fleetsData, userRoster] = await Promise.all([
            this.retrieveFleets(userId),
            this.getUserRosterWithTemplates(userId),
        ]);

        return {
            fleets: fleetsData,
            roster: userRoster,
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

    // Scenario A: Brand New Fleet
    //     Condition: No fleet record exists yet.
    //     Function: createFleetAndInsertFirstMember
    //     Action: Creates the new fleet and places the ship into slot 0.
    // Scenario B & C: Target Slot is Empty
    //     Condition: The fleet exists, but the target slotIndex is unoccupied (whether the fleet is completely empty or just has a vacant slot).
    //     Function: insertMemberIntoEmptySlot
    //     Action: Inserts an unassigned bench ship directly into that vacant slot.
    // Scenario D1: Both Ships Assigned (Swap)
    //     Condition: Target slot is occupied, and the incoming ship is already assigned to a fleet slot.
    //     Function: swapFleetMembers
    //     Action: Swaps the fleet positions of the two assigned ships.
    // Scenario D2: Target Slot Occupied, Incoming Ship Unassigned (Replace)
    //     Condition: Target slot is occupied, and the incoming ship is unassigned (on the bench).
    //     Function: replaceFleetMember
    //     Action: Evicts the occupant of the target slot and replaces them with the incoming bench ship.



    public async createFleetAndInsertFirstMember(
        userId: number,
        fleetNumber: number,
        rosterEntryId: number
    ) {
        return await db.transaction(async (tx) => {
            // 1. Verify the ship belongs to the user
            const ship = await tx.query.rosterEntries.findFirst({
                where: and(
                    eq(rosterEntries.id, rosterEntryId),
                    eq(rosterEntries.userId, userId)
                ),
            });
            if (!ship) throw new Error("Roster entry not found or unauthorized.");

            // 2. Instantiate and insert the new fleet record
            const [newFleet] = await tx
                .insert(fleets)
                .values({
                    userId,
                    fleetNumber,
                    name: `Fleet ${fleetNumber}`,
                    isLocked: false,
                })
                .returning();

            // 3. Insert the ship into slot 0
            const [newMember] = await tx
                .insert(fleetMembers)
                .values({
                    fleetId: newFleet.id,
                    rosterEntryId,
                    slotIndex: 0,
                })
                .returning();

            return {
                fleet: newFleet,
                member: newMember,
            };
        });
    }
    public async removeAndCompactFleetMember(
        userId: number,
        fleetId: number,
        rosterEntryIdToRemove: number
    ) {
        return await db.transaction(async (tx) => {
            // 1. Verify fleet ownership
            const fleet = await tx.query.fleets.findFirst({
                where: and(eq(fleets.id, fleetId), eq(fleets.userId, userId)),
            });
            if (!fleet) throw new Error("Fleet not found or unauthorized.");

            // 2. Fetch all slots for this fleet ordered by slotIndex
            const slots = await tx.query.fleetMembers.findMany({
                where: eq(fleetMembers.fleetId, fleetId),
                orderBy: (members, { asc }) => [asc(members.slotIndex)],
            });

            // Find the index of the slot holding the ship to remove
            const targetIndex = slots.findIndex(
                (s) => s.rosterEntryId === rosterEntryIdToRemove
            );

            if (targetIndex === -1) {
                throw new Error("Specified member was not found in this fleet.");
            }

            // 3. Shift rosterEntryIds left starting from the removed index
            for (let i = targetIndex; i < slots.length - 1; i++) {
                const nextRosterId = slots[i + 1].rosterEntryId;
                await tx
                    .update(fleetMembers)
                    .set({ rosterEntryId: nextRosterId })
                    .where(eq(fleetMembers.id, slots[i].id));
            }

            // 4. Clear the last occupied slot (set rosterEntryId to NULL)
            const lastSlot = slots[slots.length - 1];
            await tx
                .update(fleetMembers)
                .set({ rosterEntryId: null })
                .where(eq(fleetMembers.id, lastSlot.id));

            return {
                success: true,
                removedRosterEntryId: rosterEntryIdToRemove,
            };
        });
    }
}
//Code for rendering unlocked fleets
// //const allowedFleets = Math.min(caps.activeFleetBaseCapacity + caps.activeFleetBonusCapacity, 10);
