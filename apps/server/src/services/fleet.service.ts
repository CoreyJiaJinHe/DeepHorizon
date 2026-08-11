
import {
    fleets,
    fleetMembers,
    rosterEntries,
    playerAccountCaps
} from '../db/schema';
import { eq, max, and, sql, inArray, notInArray, asc } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client
import { PlayerRoster } from '@deephorizon/shared'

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

    public async renameFleet(userId:number, fleedId:number, newFleetName:string){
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

    public async assignToFleet(userId: number, fleetId: number, shipRosterId: number) {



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
                    nationality:true,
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

    public async getPlayerAvailableFleetSlots(userId: number){
        const playerCaps = await db.query.playerAccountCaps.findFirst({
            where: eq(playerAccountCaps.userId, userId),
        });
        if (playerCaps == undefined){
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

    public async assignFleetMember(
        userId: number,
        fleetId: number,
        rosterEntryId: number,
        targetSlotIndex: number
    ) {
        if (targetSlotIndex < 0 || targetSlotIndex > 5) {
            throw new Error("Invalid slot index. Fleet slots must be between 0 and 5.");
        }

        return await db.transaction(async (tx) => {
            // 1. Verify fleet belongs to user
            const fleet = await tx.query.fleets.findFirst({
                where: and(eq(fleets.id, fleetId), eq(fleets.userId, userId)),
            });
            if (!fleet) throw new Error("Fleet not found or unauthorized.");

            // 2. Verify roster entry belongs to user
            const rosterEntry = await tx.query.rosterEntries.findFirst({
                where: and(eq(rosterEntries.id, rosterEntryId), eq(rosterEntries.userId, userId)),
            });
            if (!rosterEntry) throw new Error("Roster entry not found or unauthorized.");

            // 3. Remove this ship if it's already assigned elsewhere in THIS fleet (prevent duplicates)
            await tx
                .delete(fleetMembers)
                .where(
                    and(
                        eq(fleetMembers.fleetId, fleetId),
                        eq(fleetMembers.rosterEntryId, rosterEntryId)
                    )
                );

            // 4. Clear out whatever ship is currently sitting in the target slot (if any)
            await tx
                .delete(fleetMembers)
                .where(
                    and(
                        eq(fleetMembers.fleetId, fleetId),
                        eq(fleetMembers.slotIndex, targetSlotIndex)
                    )
                );

            // 5. Insert the new ship into the target slot
            const [newMember] = await tx
                .insert(fleetMembers)
                .values({
                    fleetId,
                    rosterEntryId,
                    slotIndex: targetSlotIndex,
                })
                .returning();

            return newMember;
        });
    }

    public async insertMemberIntoEmptySlot(
        userId: number,
        fleetId: number,
        rosterEntryId: number,
        slotIndex: number
    ) {
        return await db.transaction(async (tx) => {
            // 1. Verify ship ownership
            const ship = await tx.query.rosterEntries.findFirst({
                where: and(
                    eq(rosterEntries.id, rosterEntryId),
                    eq(rosterEntries.userId, userId)
                ),
            });
            if (!ship) throw new Error("Roster entry not found or unauthorized.");

            // 2. Insert into the designated empty slot
            const [newMember] = await tx
                .insert(fleetMembers)
                .values({
                    fleetId,
                    rosterEntryId,
                    slotIndex,
                })
                .returning();

            return newMember;
        });
    }


    /**
     * Overwrites the occupant at (fleetId, slotIndex) with the incoming unassigned ship.
     */
    public async replaceFleetMember(
    fleetId: number,
    slotIndex: number,
    incomingRosterEntryId: number
    ) {
    return await db
        .update(fleetMembers)
        .set({ rosterEntryId: incomingRosterEntryId })
        .where(
        and(
            eq(fleetMembers.fleetId, fleetId),
            eq(fleetMembers.slotIndex, slotIndex)
        )
        )
        .returning();
    }

    public async swapFleetMembers(
        userId: number,
        fleetIdA: number,
        rosterEntryIdA: number,
        fleetIdB: number,
        rosterEntryIdB: number
    ) {
        return await db.transaction(async (tx) => {
            // 1. Fetch both fleet memberships
            const memberA = await tx.query.fleetMembers.findFirst({
                where: and(
                    eq(fleetMembers.fleetId, fleetIdA),
                    eq(fleetMembers.rosterEntryId, rosterEntryIdA)
                ),
            });

            const memberB = await tx.query.fleetMembers.findFirst({
                where: and(
                    eq(fleetMembers.fleetId, fleetIdB),
                    eq(fleetMembers.rosterEntryId, rosterEntryIdB)
                ),
            });

            if (!memberA || !memberB) {
                throw new Error("One or both ships were not found in their specified fleets.");
            }

            // 2. Verify ownership of both fleets
            const userFleets = await tx.query.fleets.findMany({
                where: and(
                    eq(fleets.userId, userId),
                    // Matches either fleet ID
                ),
            });

            const hasFleetA = userFleets.some((f) => f.id === fleetIdA);
            const hasFleetB = userFleets.some((f) => f.id === fleetIdB);

            if (!hasFleetA || !hasFleetB) {
                throw new Error("Unauthorized access to one or both fleets.");
            }

            // Capture original assignments
            const slotA = memberA.slotIndex;
            const slotB = memberB.slotIndex;

            // 3. Move Ship A -> Fleet B @ Slot B (Use temporary -1 index if swapping within same fleet)
            await tx
                .update(fleetMembers)
                .set({ slotIndex: -1 })
                .where(eq(fleetMembers.id, memberA.id));

            await tx
                .update(fleetMembers)
                .set({
                    fleetId: fleetIdA,
                    slotIndex: slotA,
                })
                .where(eq(fleetMembers.id, memberB.id));

            await tx
                .update(fleetMembers)
                .set({
                    fleetId: fleetIdB,
                    slotIndex: slotB,
                })
                .where(eq(fleetMembers.id, memberA.id));

            return {
                success: true,
                shipA: { id: rosterEntryIdA, newFleetId: fleetIdB, newSlotIndex: slotB },
                shipB: { id: rosterEntryIdB, newFleetId: fleetIdA, newSlotIndex: slotA },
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

            // 2. Fetch all current members of the fleet ordered by slotIndex ascending
            const currentMembers = await tx.query.fleetMembers.findMany({
                where: eq(fleetMembers.fleetId, fleetId),
                orderBy: (members, { asc }) => [asc(members.slotIndex)],
            });

            // 3. Filter out the member being removed
            const remainingMembers = currentMembers.filter(
                (m) => m.rosterEntryId !== rosterEntryIdToRemove
            );

            if (remainingMembers.length === currentMembers.length) {
                throw new Error("Specified member was not found in this fleet.");
            }

            // 4. Delete all current membership rows for this fleet to cleanly reset slots
            await tx.delete(fleetMembers).where(eq(fleetMembers.fleetId, fleetId));

            // 5. Re-insert remaining members with re-indexed contiguous slot numbers (0, 1, 2...)
            if (remainingMembers.length > 0) {
                const reindexedValues = remainingMembers.map((member, index) => ({
                    fleetId,
                    rosterEntryId: member.rosterEntryId,
                    slotIndex: index, // Automatically slides higher slots upwards (compacts gaps)
                }));

                await tx.insert(fleetMembers).values(reindexedValues);
            }

            return {
                success: true,
                removedRosterEntryId: rosterEntryIdToRemove,
                remainingCount: remainingMembers.length,
            };
        });
    }
}
//Code for rendering unlocked fleets
// //const allowedFleets = Math.min(caps.activeFleetBaseCapacity + caps.activeFleetBonusCapacity, 10);
