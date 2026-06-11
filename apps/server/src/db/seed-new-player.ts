import { ensureUser, syncColumnsOnConflict, seedUsers } from "./init-seed/seed-index";
import {eq,  DrizzleError} from "drizzle-orm";

import { db } from "./client";
import {
    users,
    playerBase,
    playerAccountCaps,
    playerResources,
    playerWarehouseUpgrades,
    playerPassiveRegen,
    
    CORE_RESOURCE_TYPES,
    worldTemplates,
    worldStages,
    worldStageNodes,
    worldStageRouteBranches,

    shipTemplates,
    equipmentTemplates,
    rosterEntries,

    playerEquipment,
} from "./schema";

import { type InferSelectModel } from 'drizzle-orm';
export type User = InferSelectModel<typeof users>;

const INITIAL_RESOURCES = [
    { resourceType: "fuel", amount: 3000 },
    { resourceType: "ammo", amount: 3000 },
    { resourceType: "steel", amount: 3000 },
    { resourceType: "bauxite", amount: 1500 },
    { resourceType: "instant_repair", amount: 10 },
    { resourceType: "instant_construction", amount: 5 }
] as const;

export async function seedNewPlayer(username: string, passwordHash: string) {
    try {
        // Use a transaction to ensure database atomicity (all tables succeed, or all roll back)
        const newPlayer = await db.transaction(async (tx) => {
            // 1. Seed the core user account
            await tx.insert(users)
                .values({ username, passwordHash })
                .onConflictDoNothing({ target: users.username });

            const userRow = await tx.query.users.findFirst({
                where: eq(users.username, username),
            });

            if (!userRow) {
                throw new Error("Failed to create or fetch seeded user record.");
            }

            await db.insert(playerBase).values({
                userId: userRow.id,
                level: 1,
                experience: 0,
            }).onConflictDoNothing();


            await db.insert(playerAccountCaps).values({
                userId: userRow.id,
                shipgirlCapAmount: 100,
                equipmentCapAmount: 400,
                fleetPresetCapacity: 1,
                shipEquipmentPresetCapacity: 2,
            }).onConflictDoNothing();


            await db.insert(playerResources)
                .values(INITIAL_RESOURCES.map(r => ({ userId: userRow.id, ...r })))
                .onConflictDoUpdate({
                    target: playerResources.userId,
                    set: syncColumnsOnConflict(playerResources, ['id', 'userId', 'createdAt'])
                });

            await db.insert(playerWarehouseUpgrades).values(CORE_RESOURCE_TYPES.map(type => ({ userId: userRow.id, resourceType: type, level: 1 })))
                .onConflictDoUpdate(
                    {
                        target: playerWarehouseUpgrades.userId,
                        set: syncColumnsOnConflict(playerWarehouseUpgrades, ['id', 'userId'])
                    }
                );

            await db.insert(playerPassiveRegen)
                .values(CORE_RESOURCE_TYPES.map(type => ({ userId: userRow.id, resourceType: type, level: 1 })))
                .onConflictDoUpdate(
                    {
                        target: playerPassiveRegen.userId,
                        set: syncColumnsOnConflict(playerPassiveRegen, ['id', 'userId'])
                    }
                );
                // Return the user data out of the transaction block
            return userRow;
        });

        // SUCCESS: You now safely have your userData
        console.log(`Successfully completed onboarding pipeline for: ${newPlayer.username}`);
        return newPlayer;
        
    } catch (error) {
        // ERROR HANDLING LAYER: Catching and diagnosing pipeline failures
        console.error(`[Pipeline Error] Onboarding aborted for username "${username}":`, error);

        if (error instanceof DrizzleError) {
            // Tailored message for database-specific framework errors
            throw new Error(`Database transaction failed during player onboarding: ${error.message}`);
        }

        // Generic wrapper ensures your higher-level application routes catch a predictable Error instance
        throw new Error(
            `Player initialization failed. Internal details: ${error instanceof Error ? error.message : String(error)}`
        );
    }
}