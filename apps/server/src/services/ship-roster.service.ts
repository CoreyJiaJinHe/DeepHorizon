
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
import { eq, max, and, sql } from 'drizzle-orm';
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



    }


    //Probably going to put the equipment roster stuff in here as well.
    //Fleet handling will... probably stay in fleet.service.ts. This means the fleet structuring/restructuring, and the templates.
}

