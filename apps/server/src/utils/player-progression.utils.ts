
import { and, desc, eq, lte } from 'drizzle-orm';
import {
    playerBaseFacilities,
    playerDiscoveredEquipment,
    playerLevelExpThresholds,
    playerProfiles
} from '../db/schema';
import { db } from '../db/client';
import { MAX_PLAYER_LEVEL } from '@deephorizon/shared';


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

    public async grantPlayerExperience(userId: number, experienceValue: number) {
        if (experienceValue <= 0) return null;

        return await db.transaction(async (tx) => {
            // 1. Fetch current profile
            const userAccount = await tx.query.playerProfiles.findFirst({
                where: eq(playerProfiles.userId, userId),
            });

            if (!userAccount) {
                throw new Error(`Player profile for userId ${userId} does not exist.`);
            }

            const newTotalExperience = userAccount.totalExperience + experienceValue;

            // 2. Lookup new level based on total experience threshold
            const matchedThreshold = await tx.query.playerLevelExpThresholds.findFirst({
                where: lte(playerLevelExpThresholds.totalExpToReach, BigInt(newTotalExperience)),
                orderBy: [desc(playerLevelExpThresholds.level)],
            });

            const calculatedLevel = matchedThreshold?.level ?? userAccount.level;
            const finalLevel = Math.min(calculatedLevel, MAX_PLAYER_LEVEL);
            const didLevelUp = finalLevel > userAccount.level;

            // 3. Calculate current level EXP remainder
            // Subtract totalExpToReach for current level to get progress toward next level
            const currentLevelThreshold = matchedThreshold
                ? Number(matchedThreshold.totalExpToReach)
                : 0;

            const newCurrentExperience = finalLevel >= MAX_PLAYER_LEVEL
                ? 0 // Cap current EXP at 0 once max level is reached
                : Math.max(0, newTotalExperience - currentLevelThreshold);

            // 4. Atomic update using transaction context
            const [updatedAccount] = await tx
                .update(playerProfiles)
                .set({
                    level: finalLevel,
                    experience: newCurrentExperience,
                    totalExperience: newTotalExperience,
                    updatedAt: new Date(),
                })
                .where(eq(playerProfiles.userId, userId))
                .returning();

            return {
                updatedAccount,
                previousLevel: userAccount.level,
                newLevel: finalLevel,
                didLevelUp,
                expGained: experienceValue,
            };
        });
    }
}
