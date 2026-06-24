import { GLOBAL_BASE_CAP, PLAYER_LEVEL_MULTIPLIER } from "../db/gameConfig";
import { FACILITY_CONFIG } from "../db/facilityConfig";
import {
    UserSession,
    playerBase,
    playerBaseFacilities,
    playerResources,
    resourceTypes,
    CORE_RESOURCE_TYPES,
} from "../db/schema"

import { and, eq, sql, getTableColumns, Table } from "drizzle-orm";
import { db } from "../db/client";



// The four resource types you need to calculate
type CoreResourceType = typeof CORE_RESOURCE_TYPES[number];
type ResourceType = typeof resourceTypes.enumValues[number];

interface CapCalculationParams {
    playerLevel: number;
    warehouseLevel: number;
}
export class ResourceService {
    /**
     * Calculates the absolute maximum capacity for core capped resources.
     * Formula: Base + (PlayerLvl * Multiplier) + Static Config Bonus
     */
    public static calculateMaxResourceCap({ playerLevel, warehouseLevel }: CapCalculationParams): number {
        // 1. Get the building bonus safely (fallback to 0 if level isn't defined yet)
        const warehouseBonus = FACILITY_CONFIG.warehouse.levels[warehouseLevel]?.coreResourceCapAmount ?? 0;
        
        // 2. Run your formula: Base + (PlayerLvl * 1000) + WarehouseBonus
        return GLOBAL_BASE_CAP + (playerLevel * PLAYER_LEVEL_MULTIPLIER) + warehouseBonus;
    }

    public static async findResourceCap(user: { id: number }): Promise<number> {
        // Parallel lookup: Get player base metadata AND their warehouse facility status
        const [player, warehouseFacility] = await Promise.all([
            db.query.playerBase.findFirst({ where: eq(playerBase.userId, user.id) }),
            db.query.playerBaseFacilities.findFirst({
                where: and(
                    eq(playerBaseFacilities.userId, user.id),
                    eq(playerBaseFacilities.facilityType, "warehouse")
                )
            })
        ]);

        if (!player) {
            const error = new Error('No user found');
            (error as any).statusCode = 401;
            throw error;
        }

        const warehouseLevel = warehouseFacility ? warehouseFacility.level : 1;

        return this.calculateMaxResourceCap({
            playerLevel: player.level,
            warehouseLevel: warehouseLevel
        });
    }
    // If player is lvl 12 and warehouse is lvl 1: 
    // 50,000 + (12 * 1000) + 0 = 62,000 max capacity!

    public static async regenResource(user: { id: number }, minutesPassed: number = 1) {
        // 3. Parallel fetch: Get industries, warehouse upgrades, and current resource balances
        // Refactored to fetch player base, unified refinery facility, wallet data, and the singular max cap threshold
        const [player, refineryFacility, currentBalances, maxCap] = await Promise.all([
            db.query.playerBase.findFirst({ where: eq(playerBase.userId, user.id) }),
            db.query.playerBaseFacilities.findFirst({
                where: and(
                    eq(playerBaseFacilities.userId, user.id),
                    eq(playerBaseFacilities.facilityType, "refinery")
                )
            }),
            db.select().from(playerResources).where(eq(playerResources.userId, user.id)),
            this.findResourceCap(user)
        ]);

        if (!player) {
            const error = new Error('No user found');
            (error as any).statusCode = 401;
            throw error;
        }

        const refineryLevel = refineryFacility ? refineryFacility.level : 1;
        const config = FACILITY_CONFIG.refinery.levels[refineryLevel];

        if (!config) return;

        // 4. Map current resources to a dictionary for quick lookup: { fuel: 4500, ammo: 120 }
        const currentBalanceMap = currentBalances.reduce((acc, row) => {
            acc[row.resourceType as CoreResourceType] = row.amount;
            return acc;
        }, {} as Record<CoreResourceType, number>);

        // Array mapping standard resource types to their configuration-defined hourly passive generation throughput rates
        const targetRegenArray: { type: ResourceType; rate: number }[] = [
            { type: "fuel", rate: (config.fuelRegenPerHour / 60) * minutesPassed },
            { type: "ammo", rate: (config.ammoRegenPerHour / 60) * minutesPassed },
            { type: "steel", rate: (config.steelRegenPerHour / 60) * minutesPassed },
            { type: "bauxite", rate: (config.bauxiteRegenPerHour / 60) * minutesPassed }
        ];

        // 3. Process each resource type to figure out how much can safely regenerate
        const recordsToInsert = targetRegenArray.map(({ type, rate }) => {
            // Calculate space left before hitting the ceiling
            const currentAmount = currentBalanceMap[type as CoreResourceType] ?? 0;
            const availableSpace = Math.max(0, maxCap - currentAmount);

            // Cap the gain to only what fits
            const actualGain = Math.floor(Math.min(rate, availableSpace));

            return {
                userId: player.userId,
                resourceType: type,
                amount: actualGain
            };
        }).filter(record => record.amount > 0); // Only pass rows that actually generated something

        if (recordsToInsert.length === 0) return;

        await db.insert(playerResources)
            .values(recordsToInsert)
            .onConflictDoUpdate({
                target: [playerResources.userId, playerResources.resourceType],
                set: this.accumulateColumnsOnConflict(
                    playerResources,
                    ['id', 'userId', 'resourceType', 'createdAt'],
                    ['amount']
                )
            });
    }

    public static async getPlayerInventory(userId: number) {
        const rows = await db.select().from(playerResources).where(eq(playerResources.userId, userId));

        // Convert the database array into a clean key-value object for your game logic
        const inventory = rows.reduce((acc, row) => {
            acc[row.resourceType] = row.amount;
            return acc;
        }, {} as Record<string, number>);

        // If code requests inventory.catapult, it returns undefined. 
        // Handle it with a fallback: inventory.catapult ?? 0
        return inventory;
    }

    // How to use the Accumulation Helper:
    // When a player earns loot or gathers resources, you pass the amount column into the accumulation array:
    public static async awardResource(resourceType: ResourceType, quantity: number, user: { id: number }) {
        if (quantity <= 0) return;

        let finalAwardAmount = quantity;

        // 2. Check if this is a capped resource
        const isCappedResource = (CORE_RESOURCE_TYPES as readonly string[]).includes(resourceType);
        if (isCappedResource) {
            // Fetch caps and current balances in parallel
            const [maxCap, currentWallet] = await Promise.all([
                this.findResourceCap(user),
                db.query.playerResources.findFirst({
                    where: and(
                        eq(playerResources.userId, user.id),
                        eq(playerResources.resourceType, resourceType)
                    )
                })
            ]);

            const currentAmount = currentWallet ? currentWallet.amount : 0;

            // Calculate room left inside the warehouse
            const availableSpace = Math.max(0, maxCap - currentAmount);

            // Squash the quantity down if it exceeds the remaining storage capacity
            finalAwardAmount = Math.min(quantity, availableSpace);

            // If the warehouse is completely maxed out, abort early to save DB execution
            if (finalAwardAmount <= 0) return;
        }

        // 3. Perform the Upsert operation using your accumulation helper
        await db.insert(playerResources)
            .values({
                userId: user.id,
                resourceType: resourceType,
                amount: finalAwardAmount
            })
            .onConflictDoUpdate({
                target: [playerResources.userId, playerResources.resourceType],
                set: this.accumulateColumnsOnConflict(
                    playerResources,
                    ['id', 'userId', 'resourceType', 'createdAt'],
                    ['amount']
                )
            });
    }

    /**
     * Dynamically builds an addition (`column = table.column + excluded.column`) payload 
     * for accumulation tables like currencies, resource wallets, or XP counters.
     */
    private static accumulateColumnsOnConflict<T extends Table>(
        table: T,
        conflictKeys: (keyof T['_']['columns'])[],
        accumulateKeys: (keyof T['_']['columns'])[]
    ) {
        const columns = getTableColumns(table);
        const updateSet: Record<string, any> = {};

        for (const columnName in columns) {
            if (conflictKeys.includes(columnName as keyof T['_']['columns'])) {
                continue;
            }

            const dbColumnName = columns[columnName].name;

            if (accumulateKeys.includes(columnName as keyof T['_']['columns'])) {
                const tableColumn = (table as Record<string, any>)[columnName];
                // Generates: column_name = table.column_name + excluded.column_name
                updateSet[columnName] = sql`${tableColumn} + ${sql.raw(`excluded.${dbColumnName}`)}`;
            } else {
                // Fallback to normal overwrite for timestamps like updatedAt
                updateSet[columnName] = sql.raw(`excluded.${dbColumnName}`);
            }
        }

        return updateSet;
    }
}

// /**
//  * Calculates the absolute maximum capacity for core capped resources.
//  * Formula: Base + (PlayerLvl * Multiplier) + Static Config Bonus
//  */
// export function calculateMaxResourceCap({ playerLevel, warehouseLevel }: CapCalculationParams): number {
//     // 1. Get the building bonus safely (fallback to 0 if level isn't defined yet)
//     const warehouseBonus = FACILITY_CONFIG.warehouse.levels[warehouseLevel]?.coreResourceCapAmount ?? 0;
    
//     // 2. Run your formula: Base + (PlayerLvl * 1000) + WarehouseBonus
//     return GLOBAL_BASE_CAP + (playerLevel * PLAYER_LEVEL_MULTIPLIER) + warehouseBonus;
// }

// export async function findResourceCap(user: { id: number }): Promise<number> {
//     // Parallel lookup: Get player base metadata AND their warehouse facility status
//     const [player, warehouseFacility] = await Promise.all([
//         db.query.playerBase.findFirst({ where: eq(playerBase.userId, user.id) }),
//         db.query.playerBaseFacilities.findFirst({
//             where: and(
//                 eq(playerBaseFacilities.userId, user.id),
//                 eq(playerBaseFacilities.facilityType, "warehouse")
//             )
//         })
//     ]);

//     if (!player) {
//         const error = new Error('No user found');
//         (error as any).statusCode = 401;
//         throw error;
//     }

//     const warehouseLevel = warehouseFacility ? warehouseFacility.level : 1;

//     return calculateMaxResourceCap({
//         playerLevel: player.level,
//         warehouseLevel: warehouseLevel
//     });
// }
// // If player is lvl 12 and warehouse is lvl 1: 
// // 50,000 + (12 * 1000) + 0 = 62,000 max capacity!

// export async function regenResource(user: { id: number }, minutesPassed: number = 1) {
//     // 3. Parallel fetch: Get industries, warehouse upgrades, and current resource balances
//     // Refactored to fetch player base, unified refinery facility, wallet data, and the singular max cap threshold
//     const [player, refineryFacility, currentBalances, maxCap] = await Promise.all([
//         db.query.playerBase.findFirst({ where: eq(playerBase.userId, user.id) }),
//         db.query.playerBaseFacilities.findFirst({
//             where: and(
//                 eq(playerBaseFacilities.userId, user.id),
//                 eq(playerBaseFacilities.facilityType, "refinery")
//             )
//         }),
//         db.select().from(playerResources).where(eq(playerResources.userId, user.id)),
//         findResourceCap(user)
//     ]);

//     if (!player) {
//         const error = new Error('No user found');
//         (error as any).statusCode = 401;
//         throw error;
//     }

//     const refineryLevel = refineryFacility ? refineryFacility.level : 1;
//     const config = FACILITY_CONFIG.refinery.levels[refineryLevel];

//     if (!config) return;

//     // 4. Map current resources to a dictionary for quick lookup: { fuel: 4500, ammo: 120 }
//     const currentBalanceMap = currentBalances.reduce((acc, row) => {
//         acc[row.resourceType as CoreResourceType] = row.amount;
//         return acc;
//     }, {} as Record<CoreResourceType, number>);

//     // Array mapping standard resource types to their configuration-defined hourly passive generation throughput rates
//     const targetRegenArray: { type: ResourceType; rate: number }[] = [
//         { type: "fuel", rate: (config.fuelRegenPerHour / 60) * minutesPassed },
//         { type: "ammo", rate: (config.ammoRegenPerHour / 60) * minutesPassed },
//         { type: "steel", rate: (config.steelRegenPerHour / 60) * minutesPassed },
//         { type: "bauxite", rate: (config.bauxiteRegenPerHour / 60) * minutesPassed }
//     ];

//     // 3. Process each resource type to figure out how much can safely regenerate
//     const recordsToInsert = targetRegenArray.map(({ type, rate }) => {
//         // Calculate space left before hitting the ceiling
//         const currentAmount = currentBalanceMap[type as CoreResourceType] ?? 0;
//         const availableSpace = Math.max(0, maxCap - currentAmount);

//         // Cap the gain to only what fits
//         const actualGain = Math.floor(Math.min(rate, availableSpace));

//         return {
//             userId: player.userId,
//             resourceType: type,
//             amount: actualGain
//         };
//     }).filter(record => record.amount > 0); // Only pass rows that actually generated something

//     if (recordsToInsert.length === 0) return;

//     await db.insert(playerResources)
//         .values(recordsToInsert)
//         .onConflictDoUpdate({
//             target: [playerResources.userId, playerResources.resourceType],
//             set: accumulateColumnsOnConflict(
//                 playerResources,
//                 ['id', 'userId', 'resourceType', 'createdAt'],
//                 ['amount']
//             )
//         });
// }

// export async function getPlayerInventory(userId: number) {
//     const rows = await db.select().from(playerResources).where(eq(playerResources.userId, userId));

//     // Convert the database array into a clean key-value object for your game logic
//     const inventory = rows.reduce((acc, row) => {
//         acc[row.resourceType] = row.amount;
//         return acc;
//     }, {} as Record<string, number>);

//     // If code requests inventory.catapult, it returns undefined. 
//     // Handle it with a fallback: inventory.catapult ?? 0
//     return inventory;
// }

// /**
//  * Dynamically builds an addition (`column = table.column + excluded.column`) payload 
//  * for accumulation tables like currencies, resource wallets, or XP counters.
//  */
// export function accumulateColumnsOnConflict<T extends Table>(
//     table: T,
//     conflictKeys: (keyof T['_']['columns'])[],
//     accumulateKeys: (keyof T['_']['columns'])[]
// ) {
//     const columns = getTableColumns(table);
//     const updateSet: Record<string, any> = {};

//     for (const columnName in columns) {
//         if (conflictKeys.includes(columnName as keyof T['_']['columns'])) {
//             continue;
//         }

//         const dbColumnName = columns[columnName].name;

//         if (accumulateKeys.includes(columnName as keyof T['_']['columns'])) {
//             const tableColumn = (table as Record<string, any>)[columnName];
//             // Generates: column_name = table.column_name + excluded.column_name
//             updateSet[columnName] = sql`${tableColumn} + ${sql.raw(`excluded.${dbColumnName}`)}`;
//         } else {
//             // Fallback to normal overwrite for timestamps like updatedAt
//             updateSet[columnName] = sql.raw(`excluded.${dbColumnName}`);
//         }
//     }

//     return updateSet;
// }
// // How to use the Accumulation Helper:
// // When a player earns loot or gathers resources, you pass the amount column into the accumulation array:
// export async function awardResource(resourceType: ResourceType, quantity: number, user: { id: number }) {
//     if (quantity <= 0) return;

//     let finalAwardAmount = quantity;

//     // 2. Check if this is a capped resource
//     const isCappedResource = (CORE_RESOURCE_TYPES as readonly string[]).includes(resourceType);
//     if (isCappedResource) {
//         // Fetch caps and current balances in parallel
//         const [maxCap, currentWallet] = await Promise.all([
//             findResourceCap(user),
//             db.query.playerResources.findFirst({
//                 where: and(
//                     eq(playerResources.userId, user.id),
//                     eq(playerResources.resourceType, resourceType)
//                 )
//             })
//         ]);

//         const currentAmount = currentWallet ? currentWallet.amount : 0;

//         // Calculate room left inside the warehouse
//         const availableSpace = Math.max(0, maxCap - currentAmount);

//         // Squash the quantity down if it exceeds the remaining storage capacity
//         finalAwardAmount = Math.min(quantity, availableSpace);

//         // If the warehouse is completely maxed out, abort early to save DB execution
//         if (finalAwardAmount <= 0) return;
//     }

//     // 3. Perform the Upsert operation using your accumulation helper
//     await db.insert(playerResources)
//         .values({
//             userId: user.id,
//             resourceType: resourceType,
//             amount: finalAwardAmount
//         })
//         .onConflictDoUpdate({
//             target: [playerResources.userId, playerResources.resourceType],
//             set: accumulateColumnsOnConflict(
//                 playerResources,
//                 ['id', 'userId', 'resourceType', 'createdAt'],
//                 ['amount']
//             )
//         });
// }