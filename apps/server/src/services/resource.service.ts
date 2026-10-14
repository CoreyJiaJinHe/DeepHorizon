import { GLOBAL_BASE_CAP, PLAYER_LEVEL_MULTIPLIER } from "../db/gameConfig";
import { FACILITY_CONFIG } from "../db/facilityConfig";
import {
    UserSession,
    playerProfiles,
    playerBaseFacilities,
    playerResources,
    activeGameSessions
} from "../db/schema"

import { and, eq, sql, getTableColumns, Table, inArray, notInArray, gte } from "drizzle-orm";
import { db } from "../db/client";

import {AllResourceTypes, SECONDARY_CORE_RESOURCES, CORE_RESOURCES, CoreResources} from '@deephorizon/shared'


// The four resource types you need to calculate
type CoreResourceType = CoreResources //typeof coreResourceTypes.enumValues[number];
// type SecondaryResourceType = typeof secondaryCoreResourceTypes.enumValues[number];
//type ResourceType = AllResourceTypes //typeof allResourceTypes.enumValues[number];

export type ResourcePayload =
    | { type: AllResourceTypes; quantity: number }
    | Partial<Record<AllResourceTypes, number>>;

interface CapCalculationParams {
    playerLevel: number;
    warehouseLevel: number;
}

interface ResourceCheckResult {
    hasEnough: boolean;
    missing: Partial<Record<AllResourceTypes, number>>;
}

export class ResourceService {
    public async hasEnoughResources(requiredResources: Partial<Record<AllResourceTypes, number>>, userId: number, tx?: any): Promise<ResourceCheckResult>{
        const client = tx ?? db;
        const playerResources = await ResourceService.getPlayerResources(userId, client);

        const missing: Partial<Record<AllResourceTypes, number>> = {};
        let hasEnough = true;

        for (const [resource, cost] of Object.entries(requiredResources)) {
            if (cost == null || cost <= 0) continue;

            const resKey = resource as AllResourceTypes;
            const available = playerResources[resKey] ?? 0;

            if (available < cost) {
                hasEnough = false;
                missing[resKey] = cost - available;
            }
        }

        return {
            hasEnough,
            missing,
        };
    }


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

    // If player is lvl 12 and warehouse is lvl 1: 
    // 50,000 + (12 * 1000) + 0 = 62,000 max capacity!
    /**
     * Looks up player profile & facility status to determine current resource ceiling.
     */
    public static async findResourceCap(user: { id: number }, tx?: any): Promise<number> {
        const client = tx ?? db;
        // Parallel lookup: Get player base metadata AND their warehouse facility status
        const [player, warehouseFacility] = await Promise.all([
            client.query.playerProfiles.findFirst({ where: eq(playerProfiles.userId, user.id) }),
            client.query.playerBaseFacilities.findFirst({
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
    /**
     * Heartbeat handler called by active game sessions. Returns the core five resources.
     */
    public static async syncActiveResources(userId: number, tx?: any) {
        const client = tx ?? db;
        const now = new Date();

        // 1. Fetch the active session
        const [activeSession] = await client
            .select()
            .from(activeGameSessions)
            .where(eq(activeGameSessions.userId, userId))
            .limit(1);

        if (!activeSession) {
            throw new Error("No active game session found.");
        }
        // 2. Compute time elapsed
        const lastSyncTime = new Date(activeSession.updatedAt);
        const msPassed = now.getTime() - lastSyncTime.getTime();
        const minutesPassed = msPassed / (1000 * 60);

        // 3. Process rewards and step the sliding time-window forward
        if (minutesPassed >= 1) {
            // Award the passive income
            await this.regenResource({ id: userId }, minutesPassed, client);

            // Reset the heartbeat clock to 'now'
            await client
                .update(activeGameSessions)
                .set({ updatedAt: now })
                .where(eq(activeGameSessions.id, activeSession.id));
        }

        // 4. Return the refreshed resource state
        return this.getPlayerResources(userId, client);
    }

    /**
     * Calculates and adds passive generation based on elapsed time.
     */
    public static async regenResource(user: { id: number }, minutesPassed: number = 0, tx?: any) {
        if (minutesPassed == 0) {
            const error = new Error('No time has passed');
            (error as any).statusCode = 404;
            throw error;
        }
        const client = tx ?? db;
        // 3. Parallel fetch: Get industries, warehouse upgrades, and current resource balances
        // Refactored to fetch player base, unified refinery facility, wallet data, and the singular max cap threshold
        const [player, baseResourceRefineryFacility, rareEarthRefineryFacility, currentBalances, maxCap] = await Promise.all([
            client.query.playerProfiles.findFirst({ where: eq(playerProfiles.userId, user.id) }),
            client.query.playerBaseFacilities.findFirst({
                where: and(
                    eq(playerBaseFacilities.userId, user.id),
                    eq(playerBaseFacilities.facilityType, "refinery")
                )
            }),
            client.query.playerBaseFacilities.findFirst({
                where: and(
                    eq(playerBaseFacilities.userId, user.id),
                    eq(playerBaseFacilities.facilityType, "rare_earth_refinery")
                )
            }),
            client.select().from(playerResources).where(eq(playerResources.userId, user.id)),
            this.findResourceCap(user, client)
        ]);

        if (!player) {
            const error = new Error('No user found');
            (error as any).statusCode = 401;
            throw error;
        }

        const baseResourceRefineryLevel = baseResourceRefineryFacility ? baseResourceRefineryFacility.level : 1;
        const baseResourceConfig = FACILITY_CONFIG.refinery.levels[baseResourceRefineryLevel];

        if (!baseResourceConfig) return;

        // 4. Map current resources to a dictionary for quick lookup: { fuel: 4500, ammo: 120 }
        const currentBalanceMap = currentBalances.reduce((acc: { [x: string]: any; }, row: { resourceType: string; amount: any; }) => {
            acc[row.resourceType as CoreResourceType] = row.amount;
            return acc;
        }, {} as Record<CoreResourceType, number>);

        // Array mapping standard resource types to their configuration-defined hourly passive generation throughput rates
        const targetRegenArray: { type: AllResourceTypes; rate: number }[] = [
            { type: "fuel", rate: (baseResourceConfig.fuelRegenPerHour / 60) * minutesPassed },
            { type: "ammo", rate: (baseResourceConfig.ammoRegenPerHour / 60) * minutesPassed },
            { type: "steel", rate: (baseResourceConfig.steelRegenPerHour / 60) * minutesPassed },
            { type: "bauxite", rate: (baseResourceConfig.bauxiteRegenPerHour / 60) * minutesPassed }
        ];

        if (rareEarthRefineryFacility) {
            const rareEarthRefineryLevel = rareEarthRefineryFacility.level;
            const rareEarthConfig = FACILITY_CONFIG.rare_earth_refinery?.levels[rareEarthRefineryLevel];

            if (rareEarthConfig) {
                targetRegenArray.push(
                    { type: "rare_earths", rate: (rareEarthConfig.rareEarthRegenPerHour / 60) * minutesPassed }
                );
            }
        }
        
        if (targetRegenArray.length === 0) return;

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

        await client.insert(playerResources)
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


    /*
    * Returns the core and secondary resources
    */
    public static async getPlayerResources(userId: number, tx?: any) {
        const client = tx ?? db;

        // 1. Combine the enum values into a single array for filtering
        const allowedTypes = [
            ...CORE_RESOURCES,
            ...SECONDARY_CORE_RESOURCES
        ];

        // 2. Query matching the userId AND checking if the type is in our allowed array
        const rows = await client
            .select()
            .from(playerResources)
            .where(
                and(
                    eq(playerResources.userId, userId),
                    inArray(playerResources.resourceType, allowedTypes)
                )
            );

        const defaultResources = allowedTypes.reduce((acc, type) => {
            acc[type] = 0;
            return acc;
        }, {} as Record<string, number>);

        // 4. Merge the actual database rows over the defaults
        const resources = rows.reduce((acc: Record<string, number>, row: typeof playerResources.$inferSelect) => {
            acc[row.resourceType] = row.amount;
            return acc;
        }, defaultResources); // <-- Pass the pre-populated defaults here!

        return resources;
    }
    /*
    * Returns all resources minus the core five.
    */
    public static async getPlayerInventory(userId: number, tx?: any) {
        const client = tx ?? db;

        const excludedTypes = [
            ...CORE_RESOURCES,
            // ...secondaryCoreResourceTypes.enumValues
        ];

        const rows = await client
            .select()
            .from(playerResources)
            .where(
                and(
                    eq(playerResources.userId, userId),
                    notInArray(playerResources.resourceType, excludedTypes) // Adjust column name if it's .type
                )
            );

        // Convert the database array into a clean key-value object for your game logic
        const inventory = rows.reduce((acc: Record<string, number>, row: typeof playerResources.$inferSelect) => {
            acc[row.resourceType] = row.amount;
            return acc;
        }, {} as Record<string, number>);

        // If code requests inventory.catapult, it returns undefined. 
        // Handle it with a fallback: inventory.catapult ?? 0
        return inventory;
    }

    /**
 * Awards single or multiple resources (quest rewards, loot drops, admin grants).
 * Handles capped resources safely via SQL LEAST and uncapped resources via standard addition.
 */
    public static async awardResource(payload: ResourcePayload, user: { id: number }, tx?: any): Promise<void> {
        const client = tx ?? db;

        // 1. Normalize payload into a consistent Array<{ type, quantity }>
        const itemsToAward: { type: AllResourceTypes; quantity: number }[] = [];

        if ('type' in payload && 'quantity' in payload) {
            if (payload.quantity > 0) itemsToAward.push(payload);
        } else {
            for (const [type, quantity] of Object.entries(payload)) {
                if (quantity && quantity > 0) {
                    itemsToAward.push({ type: type as AllResourceTypes, quantity });
                }
            }
        }

        if (itemsToAward.length === 0) return;

        // 2. Separate core capped resources from uncapped inventory items
        const cappedItems = itemsToAward.filter(item =>
            (CORE_RESOURCES as readonly string[]).includes(item.type)
        );
        const uncappedItems = itemsToAward.filter(item =>
            !(CORE_RESOURCES as readonly string[]).includes(item.type)
        );

        // 3. Process Capped Resources (Fuel, Ammo, Steel, Bauxite)
        if (cappedItems.length > 0) {
            const maxCap = await this.findResourceCap(user, client);

            for (const item of cappedItems) {
                await client.insert(playerResources)
                    .values({
                        userId: user.id,
                        resourceType: item.type,
                        amount: Math.min(item.quantity, maxCap)
                    })
                    .onConflictDoUpdate({
                        target: [playerResources.userId, playerResources.resourceType],
                        set: {
                            amount: sql`LEAST(${playerResources.amount} + ${item.quantity}, ${maxCap})`
                        }
                    });
            }
        }

        // 4. Process Uncapped Items (Repair Buckets, Blueprints, Materials)
        if (uncappedItems.length > 0) {
            const uncappedValues = uncappedItems.map(item => ({
                userId: user.id,
                resourceType: item.type,
                amount: item.quantity
            }));

            // Single batch upsert for all uncapped items
            await client.insert(playerResources)
                .values(uncappedValues)
                .onConflictDoUpdate({
                    target: [playerResources.userId, playerResources.resourceType],
                    set: {
                        amount: sql`${playerResources.amount} + excluded.amount`
                    }
                });
        }
    }

    public async consumeMultipleResources(
        costs: Partial<Record<AllResourceTypes, number>>,
        userId: number,
        tx?: any
    ): Promise<boolean> {

        const client = tx ?? db;

        for (const [resourceType, amount] of Object.entries(costs)) {
            if (!amount || amount <= 0) continue;
            const success = await this.consumeResource(resourceType as AllResourceTypes, amount, { id: userId }, client);
            if (!success) {
                // Throwing triggers a transaction rollback if wrapped in db.transaction
                throw new Error(`Insufficient ${resourceType} balance.`);
            }
        }
        return true;
    }

    public async consumeResource(
        resourceType: AllResourceTypes,
        quantity: number,
        user: { id: number },
        tx?: any
    ): Promise<boolean> {
        if (quantity <= 0) return true;
        const client = tx ?? db;

        // Deduct only if player has enough balance
        const result = await client
            .update(playerResources)
            .set({
                amount: sql`${playerResources.amount} - ${quantity}`
            })
            .where(
                and(
                    eq(playerResources.userId, user.id),
                    eq(playerResources.resourceType, resourceType),
                    gte(playerResources.amount, quantity) // Safety guard: balance >= cost
                )
            )
            .returning({ updatedAmount: playerResources.amount });

        // Returns true if deduction succeeded, false if insufficient funds
        return result.length > 0;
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