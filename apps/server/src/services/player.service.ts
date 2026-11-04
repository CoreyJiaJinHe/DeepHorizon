import { eq, desc, DrizzleError, count, inArray } from 'drizzle-orm';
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
    rosterEntries,
    shipTemplateEquipmentSlots,
    shipTemplates,
    playerEquipment,
    rosterEquipmentAssignments,
    playerDiscoveredEquipment,
    fleetMembers
} from '../db/schema';
import { db } from '../db/client';
import { getShipTemplateByCodeName, syncColumnsOnConflict } from "../db/init-seed/utils";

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
    public static readonly STARTER_SHIP_CODES = [
        "united_states_cairo_1861_base", "china_dingyuan_1881_base"
        // Add other starter options here if available
    ];

    private static async getFleetSize(userId:number, tx?:any){
        const client = tx ?? db

        const [accountCaps] = await client.select()
            .from(playerAccountCaps)
            .where(eq(playerAccountCaps.userId, userId))
        return (accountCaps?.activeFleetBaseCapacity ?? 1) + (accountCaps?.activeFleetBonusCapacity ?? 0);

    }
    private static async getRosterSize(userId:number, tx?:any ){
        const client = tx ?? db
        const [result] = await client
            .select({ value: count() })
            .from(rosterEntries)
            .where(eq(rosterEntries.userId, userId));

        return result?.value ?? 0;
    }

    private static async retrieveStarterShipOptions(tx?:any){
        const client = tx ?? db
        const code = this.STARTER_SHIP_CODES
        const templates = await client.query.shipTemplates.findMany({
            where: inArray(shipTemplates.code, code)
            
        })
        console.log("templates", templates)
        return templates

    }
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
            // const newPlayer = await this.seedNewPlayer(userId, );

            // Fetch and return the newly generated base state
            // await this.startGameSession(userId);
            //const resources = await ResourceService.getPlayerResources(userId)

            return {
                isNewPlayer: true,
                starterShipOptions: await this.retrieveStarterShipOptions(null)
                // playerData: newPlayer,
                //resourceData: resources,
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

        const fleetSize = await this.getFleetSize(userId, null)
        const rosterSize = await this.getRosterSize(userId, null)
        // Combine player record with computed fleetSize
        const playerDataWithFleet = {
            ...updatedPlayer,
            fleetSize,
            rosterSize
        };
        console.log(playerDataWithFleet)
        //const resources = await ResourceService.getPlayerResources(userId)
        return {
            isNewPlayer: false,
            playerData: playerDataWithFleet,
            //resourceData: resources,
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
    public static async seedNewPlayer(userId: number, shipTemplateCode: string = "japan_fubuki_1927_base") {
        try {
            return await db.transaction(async (tx) => {
                // 1. Seed Core Player Base Stats
                const [playerProfile] = await tx
                .insert(playerProfiles)
                .values({
                    userId: userId,
                    level: 1,
                    experience: 0,
                })
                .onConflictDoNothing()
                .returning();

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
                    .returning({id:fleets.id});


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
                // 5. Seed first ship
                // 5.1 Fetch the static ship template to extract baseline rules
                // const shipTemplateCode = "japan_fubuki_1927_base"
                const seededShip = await this.acquireShipForPlayer(tx, userId, shipTemplateCode)
                    
                await tx.insert(fleetMembers).values({
                    fleetId: initialFleet.id,
                    rosterEntryId: seededShip.ship.id,
                    slotIndex: 0,
                }).onConflictDoNothing();

                console.log(`Successfully completed onboarding pipeline for: ${userId}`);

                const fleetSize = await this.getFleetSize(userId, tx)
                const rosterSize = await this.getRosterSize(userId, tx)
                const playerData = {
                    ...playerProfile,
                    fleetSize,
                    rosterSize
                };

                //const resources = await ResourceService.getPlayerResources(userId)
                return {
                    isNewPlayer: false,
                    playerData: playerData,
                    //resourceData: resources,

                };
            });

        } catch (error) {
            console.error(`[Pipeline Error] Onboarding aborted for username "${userId}":`, error);

            if (error instanceof DrizzleError) {
                throw new Error(`Database transaction failed during player onboarding: ${error.message}`);
            }

            throw new Error(
                `Player initialization failed. Internal details: ${error instanceof Error ? error.message : String(error)}`
            );
        }
    }

    //This is a function cloned from ship-craft.service.ts.
    //I do not want to import shipcraftservice in this module as it would not make sense. But I also want to insert a starter ship and fleet.
    private static async acquireShipForPlayer(tx: any, userId: number, shipTemplateCode: string) {
        // 1. Fetch the static ship template to extract baseline rules
        const template = await tx.query.shipTemplates.findFirst({
            where: eq(shipTemplates.code, shipTemplateCode),
        });

        if (!template) {
            throw new Error(`Target ship template code "${shipTemplateCode}" does not exist.`);
        }

        // Fetch the corresponding configured default slots from your junction table
        const defaultSlots = await tx.query.shipTemplateEquipmentSlots.findMany({
            where: eq(shipTemplateEquipmentSlots.shipTemplateCode, shipTemplateCode)
        });
        // 2. Compute the next sequential human-readable identifier for this player's fleet profile
        const nextPlayerShipID = 1;

        // 3. Inject the finalized instance ledger row
        const [insertedShip] = await tx
            .insert(rosterEntries)
            .values({
                userId: userId,
                playerShipId: nextPlayerShipID,
                shipTemplateCode: template.code,

                // Baseline Level Config
                level: 1,
                maxLevel: 100,
                limitBreakCount: 0,

                // Snapshot baseline attributes onto instance states
                currentFirepower: template.firepower,
                currentTorpedo: template.torpedo,
                currentAa: template.aa,
                currentArmor: template.armor,
                currentEvasion: template.evasion,
                currentAsw: template.asw,
                currentLos: template.los,
                currentLuck: template.luck,

                // Current runtime pools
                bonusCapHP: 0,
                maxHp: template.hp,
                currentHp: template.hp,
                currentFuel: template.totalFuel,
                currentAmmo: template.totalAmmo,

                // --- Dynamic Aircraft Management ---
                // Initial current/max are set identical to template baseline
                currentAircraftCount: template.aircraftCount,
                maxAircraftCount: template.aircraftCount,

                // --- Rare Material Custom Slots ---
                // Always initializes at 0 upgrades added
                extraSlotsAdded: 0,

                currentMorale: 49,
                isLocked: false,
            })
            .returning();

        // 1. Collect unique equipment template codes to avoid duplicate discovery calls
        const codesToDiscover = new Set<string>();

        // 4. Loop through the slots and mint default items if configured
        for (const slot of defaultSlots) {
            // Some slots might be structurally open but empty by default
            if (!slot.defaultEquipmentTemplateCode) {
                continue;
            }

            // Step A: Materialize the weapon/item instance inside the player's warehouse tracking table
            const [newGearInstance] = await tx
                .insert(playerEquipment)
                .values({
                    userId: userId,
                    equipmentTemplateCode: slot.defaultEquipmentTemplateCode,
                    upgradeLevel: 1,
                    isLocked: false,
                })
                .returning({ id: playerEquipment.id });

            if (!newGearInstance) {
                throw new Error(`Failed to instantiate starting gear '${slot.defaultEquipmentTemplateCode}' during ship acquisition context.`);
            }

            // Step B: Bind the newly minted physical item instance directly to the ship's assigned slot index
            await tx
                .insert(rosterEquipmentAssignments)
                .values({
                    userId: userId,
                    rosterEntryId: insertedShip.id, // Direct DB primary key pointer references
                    playerShipId: insertedShip.playerShipId, // Composite block component 2 (or nextPlayerShipID)
                    slotIndex: slot.slotIndex,       // Preserves the historical index layout (0, 1, 2, etc.)
                    playerEquipmentId: newGearInstance.id
                });
            codesToDiscover.add(slot.defaultEquipmentTemplateCode);

        }
        // 5. Batch discover all unique equipment templates loaded onto this ship in a single query
        if (codesToDiscover.size > 0) {
            // Map array to batch insert payload
            const recordsToInsert = Array.from(codesToDiscover).map(code => ({
                userId: userId,
                equipmentTemplateCode: code,
            }));

            // Single DB round-trip for all unique item discoveries
            await tx
                .insert(playerDiscoveredEquipment)
                .values(recordsToInsert)
                .onConflictDoNothing();
        }
        return { 'ship': insertedShip};
    };


}