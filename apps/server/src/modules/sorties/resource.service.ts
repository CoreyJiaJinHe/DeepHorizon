import { GLOBAL_BASE_CAP, PLAYER_LEVEL_MULTIPLIER, WAREHOUSE_CONFIG, REFINERY_CONFIG } from "../../db/gameConfig";
import {
    playerWarehouseUpgrades,
    User,
    UserSession,
    users,
    playerBase,
    playerPassiveRegen,
    playerResources,
    resourceTypes,
    CORE_RESOURCE_TYPES,
} from "../../db/schema"

import { and, eq, sql, getTableColumns, Table } from "drizzle-orm";
import { db } from "../../db/client";


interface CapCalculationParams {
    playerLevel: number;
    resourceType: keyof typeof WAREHOUSE_CONFIG;
    warehouseLevel: number;
}

// The four resource types you need to calculate
type CoreResourceType = typeof CORE_RESOURCE_TYPES[number];
type ResourceType = typeof resourceTypes.enumValues[number];

/**
 * Extracts the valid level keys (e.g., 1 | 2 | 3) for a specific resource 
 * from a given configuration object.
 * * @template T - The configuration object type (e.g., typeof WAREHOUSE_CONFIG)
 *   @template R - The resource type key (e.g., 'fuel' | 'steel')
 */
type ConfigLevel<T, R extends keyof T> = keyof T[R];

export function calculateMaxResourceCap({ playerLevel, resourceType, warehouseLevel }: CapCalculationParams): number {
    // 1. Get the building bonus safely (fallback to 0 if level isn't defined yet)
    const warehouseBonus = WAREHOUSE_CONFIG[resourceType][warehouseLevel as ConfigLevel<typeof WAREHOUSE_CONFIG, typeof resourceType>] ?? 0;
    // 2. Run your formula: Base + (PlayerLvl * 1000) + WarehouseBonus
    return GLOBAL_BASE_CAP + (playerLevel * PLAYER_LEVEL_MULTIPLIER) + warehouseBonus;
}

export async function findResourceCap(user: UserSession) {
    const player = await db.query.playerBase.findFirst({ where: eq(users.id, user.id) });
    if (!player) {
        const error = new Error('No user found');
        (error as any).statusCode = 401;
        throw error;
    }
    const warehouses = await db.select()
        .from(playerWarehouseUpgrades)
        .where(eq(playerWarehouseUpgrades.userId, player.id));

    // 2. Reduce the array into a single object containing all caps
    const resourceCaps = CORE_RESOURCE_TYPES.reduce((acc, type) => {
        // Find the specific warehouse for this type
        const warehouse = warehouses.find((w) => w.resourceType === type);
        const warehouseLevel = warehouse ? warehouse.level : 1;

        // Calculate and assign to the accumulator object
        acc[type] = calculateMaxResourceCap({
            playerLevel: player.level,
            resourceType: type,
            warehouseLevel: warehouseLevel
        });

        return acc;
    }, {} as Record<typeof CORE_RESOURCE_TYPES[number], number>);

    return resourceCaps;
}

// If player is lvl 12 and warehouse is lvl 1: 
// 50,000 + (12 * 1000) + 0 = 62,000 max capacity!

export async function regenResource(user: UserSession) {
    const player = await db.query.playerBase.findFirst({ where: eq(users.id, user.id) });
    if (!player) {
        const error = new Error('No user found');
        (error as any).statusCode = 401;
        throw error;
    }

    // 3. Parallel fetch: Get industries, warehouse upgrades, and current resource balances
    const [industries, currentBalances, caps] = await Promise.all([
        db.select().from(playerPassiveRegen).where(eq(playerPassiveRegen.userId, player.id)),
        db.select().from(playerResources).where(and(
            eq(playerResources.userId, player.id),
            sql`${playerResources.resourceType} IN ${CORE_RESOURCE_TYPES}`
        )),
        findResourceCap(user)
    ]);

    // 4. Map current resources to a dictionary for quick lookup: { fuel: 4500, ammo: 120 }
    const currentBalanceMap = currentBalances.reduce((acc, row) => {
        acc[row.resourceType as CoreResourceType] = row.amount;
        return acc;
    }, {} as Record<CoreResourceType, number>);

    // 3. Process each resource type to figure out how much can safely regenerate
    const recordsToInsert = CORE_RESOURCE_TYPES.map((type) => {
        // Find industry level & calculate how much they regenerate per hour
        const industry = industries.find((i) => i.resourceType === type);
        const industryLevel = industry ? industry.level : 1;
        const regenPerHour = REFINERY_CONFIG[type][industryLevel as ConfigLevel<typeof REFINERY_CONFIG, typeof type>] ?? 0;

        // Pull the dynamic cap calculated by your findResourceCap function
        const totalCap = caps[type] ?? 0;

        // Calculate space left before hitting the ceiling
        const currentAmount = currentBalanceMap[type] ?? 0;
        const availableSpace = Math.max(0, totalCap - currentAmount);

        // Cap the gain to only what fits
        const actualGain = Math.min(regenPerHour, availableSpace);

        return {
            userId: player.id,
            resourceType: type,
            amount: actualGain
        };
    }).filter(record => record.amount > 0); // Only pass rows that actually generated something

    if (recordsToInsert.length === 0) return;

    await db.insert(playerResources)
        .values(recordsToInsert)
        .onConflictDoUpdate({
            target: [playerResources.userId, playerResources.resourceType],
            set: accumulateColumnsOnConflict(
                playerResources,
                ['id', 'userId', 'resourceType', 'createdAt'],
                ['amount']
            )
        });

}

export async function getPlayerInventory(userId: number) {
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

/**
 * Dynamically builds an addition (`column = table.column + excluded.column`) payload 
 * for accumulation tables like currencies, resource wallets, or XP counters.
 */
export function accumulateColumnsOnConflict<T extends Table>(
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

// How to use the Accumulation Helper:
// When a player earns loot or gathers resources, you pass the amount column into the accumulation array:
export async function awardResource(resourceType: ResourceType, quantity: number, user: UserSession) {
    if (quantity <= 0) return;

    let finalAwardAmount = quantity;

    // 2. Check if this is a capped resource
    const isCappedResource = (CORE_RESOURCE_TYPES as readonly string[]).includes(resourceType);
    if (isCappedResource) {
        // Fetch caps and current balances in parallel
        const [caps, currentWallet] = await Promise.all([
            findResourceCap(user),
            db.select()
                .from(playerResources)
                .where(and(
                    eq(playerResources.userId, user.id),
                    eq(playerResources.resourceType, resourceType)
                ))
                .then(res => res[0]) // Get the first record if it exists
        ]);

        const currentAmount = currentWallet ? currentWallet.amount : 0;
        const maxCap = caps[resourceType as typeof CORE_RESOURCE_TYPES[number]] ?? 0;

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
            set: accumulateColumnsOnConflict(
                playerResources,
                ['id', 'userId', 'resourceType', 'createdAt'],
                ['amount']
            )
        });
}