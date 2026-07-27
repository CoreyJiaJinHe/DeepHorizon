
import { and, eq } from 'drizzle-orm';
import {
    playerBaseFacilities,
    playerDiscoveredEquipment,
} from '../db/schema';
import { db } from '../db/client';


export class PlayerProgressionService {
    public async hasUnlockedRareEarths(userId: number): Promise<boolean> {
        const refinery = await db.query.playerBaseFacilities.findFirst({
            where: and(
                eq(playerBaseFacilities.userId, userId),
                eq(playerBaseFacilities.facilityType, "rare_earth_refinery")
            ),
        });

        // Unlocked if the refinery facility exists and is at least level 1
        return !!refinery && refinery.level > 0;
    }
}
