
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
            where: eq(rosterEntries.userId, userId)
        })
        if (playerRoster.length == 0)
            return null

        return playerRoster
        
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

