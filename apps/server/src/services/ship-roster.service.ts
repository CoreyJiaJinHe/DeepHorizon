
import {
    shipPoolAssignments,
    rosterEntries,
    shipTemplates,
    craftingPoolEnum,
    playerAccountCaps,
    shipyardSlot,
    shipTemplateEquipmentSlots,
    playerBaseFacilities,
    playerEquipment,
    rosterEquipmentAssignments
} from '../db/schema';
import { eq, max, and, sql, inArray, notInArray} from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client


export class PlayerRosterService {

    public async getPlayerShipRoster(userId: number): Promise<any> {
        const playerRoster = await db.query.rosterEntries.findMany({
            where: eq(rosterEntries.userId, userId),
            with: {
                // 1. Pull the ship template
                shipTemplate: {
                    columns: {
                        name: true, // Only fetch the name to keep the payload light
                        nationality: true,
                        shipType: true,
                        launchYear: true,
                        speed: true,
                        range: true,
                    }
                },
                // 2. Pull the equipment slots assigned to this ship
                equipmentAssignments: {
                    columns: {
                        slotIndex: true,
                        planesAllocated: true,
                    },
                    with: {
                        // 3. Pull the actual weapon/gear instance mounted in that slot
                        equipmentInstance: {
                            columns: {
                                id: true,
                                equipmentTemplateCode: true,
                                upgradeLevel: true,
                                isLocked: true,
                            }
                        }
                    }
                }
            }
        })
        if (playerRoster.length == 0)
            return null

        return playerRoster.map(entry => ({
            ...entry,
            name: entry.shipTemplate?.name || 'Unknown Ship',
            nationality: entry.shipTemplate?.nationality || 'Unknown',
            shipType: entry.shipTemplate?.shipType || 'destroyer',
            launchYear: entry.shipTemplate?.launchYear || 1900,
            isLocked: entry.isLocked,

            hp: entry.currentHp,
            fp: entry.currentFirepower,
            tp: entry.currentTorpedo,
            aa: entry.currentAa,
            armor: entry.currentArmor,
            speed: entry.shipTemplate?.speed,
            range: entry.shipTemplate?.range,

            shipTemplate: undefined,  // Removes the nested object if you don't want it
            equipmentAssignments: undefined,

            equipment: entry.equipmentAssignments.map(assignment => ({
                slotIndex: assignment.slotIndex,
                id: assignment.equipmentInstance?.id ?? null,
                code: assignment.equipmentInstance?.equipmentTemplateCode ?? null,
                isLocked: assignment.equipmentInstance?.isLocked ?? false, // Defaults to false if empty slot
            }))
        }));
    }

    public async getPlayerShipEquipment(userId: number, playerShipId: number): Promise<any> {
        const shipEquipment = await db.query.rosterEquipmentAssignments.findMany({
            where:
                and(eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, playerShipId)
                ),
        })
        if (!shipEquipment)
            return null
        return shipEquipment
    }



    /**
     * Deletes ships from the player's roster.
     * Optionally deletes any associated roster equipment assignments.
     * 
     * @param userId - The ID of the player
     * @param playerShipIds - Array of ship IDs to remove
     * @param deleteEquipment - If true, deletes associated equipment assignments. Defaults to true.
     */
    public async deleteShipFromPlayerRoster(userId: number, playerShipIds: number[], deleteEquipment: boolean = true): Promise<any> {
        // Safety check: ensure we actually have IDs to process
        if (!playerShipIds || playerShipIds.length === 0) {
            return { success: false, message: "No ship IDs provided." };
        }
        // Wrap the entire flow in a transaction to guarantee atomic execution
        return await db.transaction(async (tx) => {

            // 1. Fetch matching roster entries to check lock statuses
            const matchingShips = await tx.query.rosterEntries.findMany({
                where: and(
                    eq(rosterEntries.userId, userId),
                    inArray(rosterEntries.id, playerShipIds)
                )
            });

            if (matchingShips.length === 0) {
                tx.rollback();
                return { success: false, message: "No matching roster entries found to delete." };
            }

            // 2. Redundancy Check A: Abort if ANY targeted ship is locked
            const lockedShips = matchingShips.filter(ship => ship.isLocked === true);
            if (lockedShips.length > 0) {
                const lockedIds = lockedShips.map(s => s.id).join(', ');
                throw new Error(`Deletion aborted. The following ships are locked: [${lockedIds}]`);
            }

            const validShipIds = matchingShips.map(ship => ship.id);

            // 3. Fetch assignments for these ships to inspect their attached gear
            const assignments = await tx.query.rosterEquipmentAssignments.findMany({
                where: and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    inArray(rosterEquipmentAssignments.playerShipId, validShipIds)
                )
            });

            const equipmentIds = assignments
                .map(a => a.playerEquipmentId)
                .filter((id): id is number => id !== null);

            // 4. Redundancy Check B: Inspect the underlying equipment lock status
            if (equipmentIds.length > 0) {
                const equippedItems = await tx.query.playerEquipment.findMany({
                    where: and(
                        eq(playerEquipment.userId, userId),
                        inArray(playerEquipment.id, equipmentIds)
                    )
                });

                const lockedEquipment = equippedItems.filter(item => item.isLocked === true);

                if (lockedEquipment.length > 0) {
                    const lockedEquipIds = lockedEquipment.map(item => item.id).join(', ');
                    throw new Error(`Deletion aborted. The targeted ships contain locked equipment: [${lockedEquipIds}]`);
                }

                // 5. If check passes and deleteEquipment is true, destroy the actual physical inventory records
                if (deleteEquipment) {
                    await tx.delete(playerEquipment)
                        .where(
                            and(
                                eq(playerEquipment.userId, userId),
                                inArray(playerEquipment.id, equipmentIds)
                            )
                        );
                }
            }

            // 6. ALWAYS clear the slot assignments table for these ships (whether items were destroyed or unequipped)
            if (assignments.length > 0) {
                await tx.delete(rosterEquipmentAssignments)
                    .where(
                        and(
                            eq(rosterEquipmentAssignments.userId, userId),
                            inArray(rosterEquipmentAssignments.playerShipId, validShipIds)
                        )
                    );
            }

            // 7. Delete the ships themselves
            await tx.delete(rosterEntries)
                .where(
                    and(
                        eq(rosterEntries.userId, userId),
                        inArray(rosterEntries.id, validShipIds)
                    )
                );

            return {
                success: true,
                message: `Successfully deleted ${validShipIds.length} ship(s) and cleared their slots. ${deleteEquipment ? 'Associated equipment was permanently deleted.' : 'Associated equipment was returned to inventory.'
                    }`
            };
        });
    }

    public async getPlayerEquipmentRoster(userId: number): Promise<any> {
        // 1. Fetch all equipment IDs currently assigned to any ship slot for this user
        const activeAssignments = await db.query.rosterEquipmentAssignments.findMany({
            columns: {
                playerEquipmentId: true,
            },
            where: eq(rosterEquipmentAssignments.userId, userId),
        });

        // Extract the IDs into a flat array of numbers (filtering out nulls if any)
        const assignedEquipmentIds = activeAssignments
            .map((a) => a.playerEquipmentId)
            .filter((id): id is number => id !== null);

        // 2. Query the playerEquipment table
        // If there are assignments, omit them. Otherwise, pull the entire inventory.
        const equipmentInventory = await db.query.playerEquipment.findMany({
            where: and(
                eq(playerEquipment.userId, userId),
                assignedEquipmentIds.length > 0
                    ? notInArray(playerEquipment.id, assignedEquipmentIds)
                    : undefined // No assignments means nothing is filtered out
            ),
        });

        return equipmentInventory;

    }


    //Probably going to put the equipment roster stuff in here as well.
    //Fleet handling will... probably stay in fleet.service.ts. This means the fleet structuring/restructuring, and the templates.
}

