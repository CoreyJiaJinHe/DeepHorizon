import { eq, desc, DrizzleError, count } from 'drizzle-orm';
import {
    users,
    playerProfiles,
    activeUserSessions,
    playerAccountCaps,
    playerResources,
    playerBaseFacilities,
    facilityTypeEnum,
    activeGameSessions,
    gameSessions,
    fleets,
    rosterEntries
} from '../db/schema';
import { db } from '../db/client';
import { ensureUser, syncColumnsOnConflict, seedUsers } from "../db/init-seed/seed-index";

import { type InferSelectModel } from 'drizzle-orm';
export type User = InferSelectModel<typeof users>;


import { ResourceService } from "./resource.service";
const INITIAL_RESOURCES = [
    { resourceType: "fuel", amount: 3000 },
    { resourceType: "ammo", amount: 3000 },
    { resourceType: "steel", amount: 3000 },
    { resourceType: "bauxite", amount: 1500 },
    { resourceType: "instant_repair", amount: 10 },
    { resourceType: "instant_construction", amount: 5 }
] as const;

export class PlayerService {
    /**
     * Evaluates the player's profile state.
     * If they have an account but no game state, it runs the onboarding initialization.
     * If they are returning, it returns their profile data to resume.
     */
    public static async enterGame(userId: number) {
        // 1. Check if the player profile state already exists
        const [existingPlayer] = await db
            .select()
            .from(playerProfiles)
            .where(eq(playerProfiles.userId, userId))
            .limit(1);

        if (!existingPlayer) {
            // 2. Fetch the user row to get the username/passwordHash for your seed pipeline
            const [userRow] = await db
                .select()
                .from(users)
                .where(eq(users.id, userId))
                .limit(1);

            if (!userRow) {
                throw new Error("User account not found.");
            }

            // 3. First time hitting "Play" / "New Game": Run your transactional seed pipeline
            console.log(`[PlayerService] Initiating first-time game state seeding for user ID: ${userId}`);
            const newPlayer = await this.seedNewPlayer(userRow.username, userId);

            // Fetch and return the newly generated base state
            await this.startGameSession(userId);
            const resources = await ResourceService.getPlayerResources(userId)

            return {
                isNewPlayer: true,
                playerData: newPlayer,
                resourceData: resources,
            };
        }

        const [lastGameSession] = await db
            .select()
            .from(gameSessions)
            .where(eq(gameSessions.userId, userId))
            .orderBy(desc(gameSessions.endedAt))
            .limit(1);

        if (lastGameSession) {
            const now = new Date();
            const msPassed = now.getTime() - new Date(lastGameSession.endedAt).getTime();
            const minutesPassed = msPassed / (1000 * 60);

            // Only calculate if at least 1 minute has ticked by
            if (minutesPassed >= 1) {
                console.log(`[PlayerService] Catching up passive generation: ${minutesPassed.toFixed(2)} minutes offline.`);
                await ResourceService.regenResource({ id: userId }, minutesPassed);
            }
        }
        await this.startGameSession(userId);

        // 4. Returning Player: Resume existing contents
        console.log(`[PlayerService] Resuming existing game state for user ID: ${userId}`);
        const [updatedPlayer] = await db
            .select()
            .from(playerProfiles)
            .where(eq(playerProfiles.userId, userId))
            .limit(1);

        const [accountCaps] = await db.select()
        .from(playerAccountCaps)
        .where(eq(playerAccountCaps.userId, userId))

        console.log (accountCaps)
        const fleetSize = (accountCaps?.activeFleetBaseCapacity ?? 1) + (accountCaps?.activeFleetBonusCapacity ?? 0);

        const [{ value: rosterSize }] = await db
            .select({ value: count() })
            .from(rosterEntries)
            .where(eq(rosterEntries.userId, userId));
        // Combine player record with computed fleetSize
        const playerDataWithFleet = {
            ...updatedPlayer,
            fleetSize,
            rosterSize
        };

        const resources = await ResourceService.getPlayerResources(userId)
        return {
            isNewPlayer: false,
            playerData: playerDataWithFleet,
            resourceData: resources,
            
        };
    }

    /**
   * Closes out game sessions cleanly when a player explicitly disconnects or logs out.
   */
    public static async exitGame(userId: number) {
        const [activeSession] = await db
            .select()
            .from(activeGameSessions)
            .where(eq(activeGameSessions.userId, userId))
            .limit(1);

        if (activeSession) {
            await db.insert(gameSessions).values({
                userId: activeSession.userId,
                startedAt: activeSession.createdAt,
                endedAt: new Date(),
            });

            await db.delete(activeGameSessions).where(eq(activeGameSessions.userId, userId));
            console.log(`[PlayerService] Logged explicit gameplay exit for user ID: ${userId}`);
        }
    }
    /**
     * Internal transactional routine to cycle session states safely
     */
    private static async startGameSession(userId: number) {
        const [staleGameSession] = await db
            .select()
            .from(activeGameSessions)
            .where(eq(activeGameSessions.userId, userId))
            .limit(1);

        if (staleGameSession) {
            // Archive the unclosed/stale game row to historical logs
            await db.insert(gameSessions).values({
                userId: staleGameSession.userId,
                startedAt: staleGameSession.createdAt,
                endedAt: new Date(),
            });

            // Erase from the active tracker table
            await db.delete(activeGameSessions).where(eq(activeGameSessions.userId, userId));
        }

        // Provision the new active session row
        await db.insert(activeGameSessions).values({ userId });
    }
    /**
   * Core game-start seed pipeline
   */
    private static async seedNewPlayer(username: string, userId: number) {
        try {
            return await db.transaction(async (tx) => {
                // 1. Seed Core Player Base Stats
                await tx.insert(playerProfiles).values({
                    userId: userId,
                    level: 1,
                    experience: 0,
                }).onConflictDoNothing();

                // 2. Seed Account Caps
                await tx.insert(playerAccountCaps).values({
                    userId: userId,
                    shipgirlCapAmount: 100,
                    equipmentCapAmount: 400,
                    fleetPresetCapacity: 1,
                    shipEquipmentPresetCapacity: 2,
                }).onConflictDoNothing();
                
                // 2.1 Seed initial fleet record.
                const [initialFleet] = await tx
                    .insert(fleets)
                    .values({
                        userId,
                        fleetNumber: 1,
                        name: "Fleet 1",
                        isLocked: false,
                    })
                    .returning();

                    
                // 3. Seed Initial Resources
                await tx.insert(playerResources)
                    .values(INITIAL_RESOURCES.map(r => ({ userId, ...r })))
                    .onConflictDoUpdate({
                        target: [playerResources.userId, playerResources.resourceType],
                        set: syncColumnsOnConflict(playerResources, ['id', 'userId', 'createdAt'])
                    });

                // 4. Seed Default Level 1 Facilities
                const standardFacilities = facilityTypeEnum.enumValues;
                await tx.insert(playerBaseFacilities)
                    .values(
                        standardFacilities.map((type) => ({
                            userId: userId,
                            facilityType: type,
                            level: 1,
                        }))
                    )
                    .onConflictDoUpdate({
                        target: [playerBaseFacilities.userId, playerBaseFacilities.facilityType],
                        set: syncColumnsOnConflict(playerBaseFacilities, ['id', 'userId', 'facilityType'])
                    });

                // Pull the final created playerProfiles state to return to the client
                const [playerRow] = await tx
                    .select()
                    .from(playerProfiles)
                    .where(eq(playerProfiles.userId, userId))
                    .limit(1);
                if (!playerRow) {
                    throw new Error("Failed to fetch initialized player base record.");
                }

                console.log(`Successfully completed onboarding pipeline for: ${username}`);
                return playerRow;
            });

        } catch (error) {
            console.error(`[Pipeline Error] Onboarding aborted for username "${username}":`, error);

            if (error instanceof DrizzleError) {
                throw new Error(`Database transaction failed during player onboarding: ${error.message}`);
            }

            throw new Error(
                `Player initialization failed. Internal details: ${error instanceof Error ? error.message : String(error)}`
            );
        }
    }


}
