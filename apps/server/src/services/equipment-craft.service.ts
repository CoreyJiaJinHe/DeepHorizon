import {
    equipmentRecipes,
    equipmentTemplates,
    playerDiscoveredEquipment,
    playerEquipment,
} from '../db/schema';
import { eq, max, and, sql, lt } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client

import { PlayerDiscoveryService } from '../utils/player-discovery.utils';
import { PlayerProgressionService } from '../utils/player-progression.utils';
import { ResourceService } from './resource.service'
import { allResourceTypes as ResourceType } from '@deephorizon/shared'

/**
 * Input structure for resource-based random crafting.
 * Rare earths are strictly optional and will default to 0 if omitted by the client.
 */
interface CraftingInput {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rare_earths?: number;
}
export class EquipmentCraftService {
    constructor(
        private readonly progressionService: PlayerProgressionService, // Inject progression service
        private readonly playerDiscoveryService: PlayerDiscoveryService,
        private readonly playerResourceService: ResourceService
    ) { }

    /** Maximum allowable Euclidean distance before an input triggers an immediate Total Bomb. */
    private readonly MAX_ALLOWED_DISTANCE = 150;
    /** Flat weight assigned to the absolute failure / resource loss outcome in the weighted pool. */
    private readonly FAILURE_DUMMY_WEIGHT = 10.0;

    /**
     * Core Mechanics:
        * - Resource Vector & Euclidean Distance: Inputs are treated as a 5-dimensional coordinate 
        *   (fuel, ammo, steel, bauxite, rare_earths) and measured against known recipe costs using Euclidean distance ($d$).
        * - Hard Cutoff Threshold: Before weighting, the system finds the closest recipe. If the minimum distance 
        *   exceeds MAX_ALLOWED_DISTANCE (150), the roll immediately short-circuits into a TOTAL_BOMB (complete resource loss).
        * - Weighted Gacha Pool: Valid inputs calculate weights via inverse distance decay (1 / (d + 1)), bounded by a minimum floor (0.0001).
        * - Failure Dummy Entry: The pool always includes a hardcoded failure entry with a flat weight (10.0), representing baseline resource loss/malfunction.
        * - Discovery Integration: Rolling a recipe registers it with the player discovery service, unlocking direct crafting while keeping the item in the random pool for duplicates.
        *
        * @param tx - The current Drizzle ORM database transaction client.
        * @param input - The resources allocated by the player for the craft.
        * @param userId - The ID of the player performing the craft.
        * @param onlyRareEarthsPool - Optional flag to restrict the roll strictly to recipes requiring rare earths.
        * @param count - Optional number for the user to perform a multicraft sequence. Restricted between 1-10.
        * @returns An object containing the resolution outcome and the crafted item code (if successful).
     */
    public async executeRandomCraft(
        tx: any,
        input: CraftingInput,
        userId: number,
        onlyRareEarthsPool: boolean = false,
        count: number,
    ) {
        const client = tx ?? db;
        // Normalize input to ensure optional fields safely default to 0
        const normalizedInput: Required<CraftingInput> = {
            fuel: input.fuel,
            ammo: input.ammo,
            steel: input.steel,
            bauxite: input.bauxite,
            rare_earths: input.rare_earths ?? 0,
        };

        // Base resource costs scaled by count
        const baseResourceInput: Partial<Record<typeof ResourceType[number], number>> = {
            fuel: normalizedInput.fuel * count,
            ammo: normalizedInput.ammo * count,
            steel: normalizedInput.steel * count,
            bauxite: normalizedInput.bauxite * count,
            rare_earths: normalizedInput.rare_earths * count,
        };
        // For the upfront sufficiency check, assume maximum potential success (count development materials) 
        // to guarantee the player has enough liquidity for the entire batch.
        const validationInput: Partial<Record<typeof ResourceType[number], number>> = {
            ...baseResourceInput,
            development_material: count,
        };


        // Check if player has unlocked rare earths via their base facilities
        const hasUnlockedRareEarths = await this.progressionService.hasUnlockedRareEarths(userId);

        const hasRareEarths = normalizedInput.rare_earths > 0;
        // If they try to use rare earths without unlocking the facility, reject or strip it
        if (normalizedInput.rare_earths > 0 && !hasUnlockedRareEarths) {
            throw new Error("Rare earth refinery required to utilize rare earth resources.");
        }
        // 3. Fail-fast resource verification at the service boundary
        console.log(validationInput)
        const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(validationInput, userId, client);
        if (!hasEnough) {
            const missingStr = Object.entries(missing)
                .map(([res, amt]) => `${res}: ${amt}`)
                .join(", ");
            throw new Error(`Insufficient resources for this crafting batch. Missing: ${missingStr}`);
        }
        // 1. Fetch craftable recipes using Drizzle relations
        const rawRecipes = await client.query.equipmentRecipes.findMany({
            with: {
                equipmentTemplate: true,
            },
        });

        const craftableRecipes = rawRecipes.filter((r: any) => r.equipmentTemplate?.isCraftable);

        if (craftableRecipes.length === 0) {
            throw new Error("No craftable recipes found in the database.");
        }


        // 2. Hard Cutoff Check: Find the minimum Euclidean distance to any valid recipe.
        // If the player's input is too far from any known recipe, short-circuit to a Total Bomb.
        let minDistance = Infinity;
        for (const recipe of craftableRecipes) {
            const costs = recipe.costs as Record<string, number>;
            const dist = this.calculateRawDistance(normalizedInput, costs);
            if (dist < minDistance) {
                minDistance = dist;
            }
        }

        if (minDistance > this.MAX_ALLOWED_DISTANCE) {
            await this.playerResourceService.consumeMultipleResources(baseResourceInput, userId, client);

            return Array.from({ length: count }, () => ({
                outcome: "TOTAL_BOMB" as const,
                equipmentTemplateCode: null,
                name: null,
                description: null,
                rarity: null,
                type: null,
                message: "Your resource configuration was too far off target. Total resource loss."
            }));
        }

        // 3. Filter recipes and build the weighted selection pool (including the Failure Dummy entry)
        const weightedPool = this.getWeightedRecipePool(craftableRecipes, normalizedInput, hasRareEarths, hasUnlockedRareEarths, onlyRareEarthsPool);

        if (weightedPool.length === 0) {
            throw new Error("No matching recipes available for the given resource inputs.");
        }
        // Create a lookup map for recipes to quickly grab template details
        const recipeMap = new Map<string, any>();
        for (const recipe of craftableRecipes) {
            recipeMap.set(recipe.code, recipe);
        }

        const results: Array<any> = [];
        const successfulCodes: string[] = [];
        let successCount = 0;

        // 4. Perform weighted random selection across the pool for the specified count
        for (let i = 0; i < count; i++) {
            const craftedItemCode = this.selectRandomRecipe(weightedPool);

            // Outcome 1: Total Bomb (Hit the failure dummy entry)
            if (craftedItemCode === null) {
                results.push({
                    outcome: "FAILURE",
                    equipmentTemplateCode: null,
                    name: null,
                    description: null,
                    rarity: null,
                    type: null,
                    message: "The experiment destabilized. Total resource loss."
                });
                continue;
            }

            const template = await client.query.equipmentTemplates.findFirst(
                { where: eq(equipmentTemplates.code, craftedItemCode) }
            )

            successCount++;
            // console.log("template", template)
            successfulCodes.push(craftedItemCode);
            results.push({
                outcome: "SUCCESS",
                equipmentTemplateCode: template?.code ?? craftedItemCode,
                name: template?.name ?? null,
                description: template?.description ?? null,
                rarity: template?.rarity ?? null,
                type: template?.type ?? null,
            });
        }

        // 5. Register discoveries in a single batch operation
        if (successfulCodes.length > 0) {
            await this.playerDiscoveryService.discoverEquipmentBatch(tx, userId, successfulCodes);
        }

        // 8. Assemble final consumption payload based on actual successes and execute persistence
        const finalConsumptionInput: Partial<Record<typeof ResourceType[number], number>> = {
            ...baseResourceInput,
            ...(successCount > 0 ? { development_material: successCount } : {}),
        };
        // Consume resources for the entire batch count once
        await this.playerResourceService.consumeMultipleResources(finalConsumptionInput, userId, client);

        // Insert successful gear into the player's equipment roster
        await this.insertIntoPlayerEquipmentRoster(successfulCodes, userId, client);

        return results
    }


    private async insertIntoPlayerEquipmentRoster(craftedItemCodes: string[], userId: number, tx?: any) {
        if (craftedItemCodes.length === 0) return [];
        const client = tx ?? db;

        // Bulk insert all successful equipment instances into the player's warehouse tracking table
        await client
            .insert(playerEquipment)
            .values(
                craftedItemCodes.map((code) => ({
                    userId: userId,
                    equipmentTemplateCode: code,
                    upgradeLevel: 0,
                    isLocked: false,
                }))
            );
    }
    /**
     * Filters available recipes based on resource criteria and constructs the weighted selection pool.
     * Inserts the flat-weight Failure Dummy entry alongside distance-weighted recipe entries.
     */
    private getWeightedRecipePool(
        recipes: any[],
        input: Required<CraftingInput>,
        hasRareEarths: boolean,
        hasUnlockedRareEarths: boolean,
        onlyRareEarthsPool: boolean
    ): { recipeCode: string | null; weight: number }[] {
        // Initialize pool with the absolute failure / nothing dummy entry
        const pool: { recipeCode: string | null; weight: number }[] = [{
            recipeCode: null,
            weight: this.FAILURE_DUMMY_WEIGHT
        }];

        const filteredRecipes = recipes.filter(recipe => {
            const costs = recipe.costs as Record<string, number>;
            const recipeRequiresRareEarths = (costs['rare_earths'] || 0) > 0;

            // Hard gate: If the recipe requires rare earths and the user hasn't unlocked the facility, skip it entirely
            if (recipeRequiresRareEarths && !hasUnlockedRareEarths) {
                return false;
            }

            if (!hasRareEarths)
                return !recipeRequiresRareEarths;

            return onlyRareEarthsPool ? recipeRequiresRareEarths : true;
        });

        for (const recipe of filteredRecipes) {
            pool.push({
                recipeCode: recipe.equipmentTemplateCode,
                weight: this.calculateRecipeWeight(input, recipe.costs as Record<string, number>),
            });
        }

        return pool;
    }
    /**
     * Selects an entry from the weighted pool using a standard cumulative probability algorithm.
     */
    private selectRandomRecipe(weightedPool: { recipeCode: string | null; weight: number }[]): string | null {
        const totalWeight = weightedPool.reduce((sum, item) => sum + item.weight, 0);
        let randomThreshold = Math.random() * totalWeight;

        for (const item of weightedPool) {
            if (randomThreshold < item.weight) {
                return item.recipeCode;
            }
            randomThreshold -= item.weight;
        }

        return weightedPool[weightedPool.length - 1].recipeCode;
    }

    /**
     * Calculates the raw Euclidean distance ($d$) between the player's resource input 
     * and a specific recipe's resource costs across all 5 dimensions.
     */
    private calculateRawDistance(
        input: Required<CraftingInput>,
        costs: Record<string, number>
    ): number {
        return Math.sqrt(
            Math.pow(input.fuel - (costs['fuel'] || 0), 2) +
            Math.pow(input.ammo - (costs['ammo'] || 0), 2) +
            Math.pow(input.steel - (costs['steel'] || 0), 2) +
            Math.pow(input.bauxite - (costs['bauxite'] || 0), 2) +
            Math.pow(input.rare_earths - (costs['rare_earths'] || 0), 2)
        );
    }

    /**
     * Converts raw Euclidean distance into a selection weight using the formula: weight = 1 / (distance + 1).
     * Applies a minimum weight floor to ensure distant recipes retain a microscopic chance of rolling.
     */
    private calculateRecipeWeight(
        input: Required<CraftingInput>,
        costs: Record<string, number>
    ): number {
        const distance = this.calculateRawDistance(input, costs);
        return Math.max(1 / (distance + 1), 0.0001);
    }

    public async getPlayerRecipeBook(userId: number) {
        const rawRecipes = await this.fetchAllCraftableRecipes();
        const discoveredCodes = await this.fetchPlayerDiscoveredCodes(userId);
        const hasUnlockedRareEarths = await this.progressionService.hasUnlockedRareEarths(userId);
        return rawRecipes
            .map(recipe => this.formatRecipeForFrontend(recipe, discoveredCodes, hasUnlockedRareEarths))
            .filter(Boolean);
    }

    private async fetchAllCraftableRecipes() {
        const rawRecipes = await db.query.equipmentRecipes.findMany({
            with: {
                equipmentTemplate: true,
            },
        });

        return rawRecipes.filter((r: any) => r.equipmentTemplate?.isCraftable);
    }

    private async fetchPlayerDiscoveredCodes(userId: number): Promise<Set<string>> {
        const discoveredRecords = await db.query.playerDiscoveredEquipment.findMany({
            where: eq(playerDiscoveredEquipment.userId, userId),
        });

        return new Set(discoveredRecords.map((d: any) => d.equipmentTemplateCode));
    }

    private formatRecipeForFrontend(recipe: any, discoveredCodes: Set<string>, hasUnlockedRareEarths: boolean) {
        const templateCode = recipe.equipmentTemplateCode;
        const isDiscovered = discoveredCodes.has(templateCode);
        const costs = recipe.costs as Record<string, number>;
        const requiresRareEarths = (costs['rare_earths'] || 0) > 0;

        // Gate: Hide rare-earth recipes completely if the player hasn't unlocked the facility yet
        if (requiresRareEarths && !hasUnlockedRareEarths) {
            return null;
        }

        // Undiscovered: Redact metadata and costs to prevent client-side leaks
        if (!isDiscovered) {
            return {
                equipmentTemplateCode: templateCode,
                isDiscovered: false,
                name: "???",
                description: "Undiscovered equipment blueprint.",
                rarity: recipe.equipmentTemplate.rarity,
                type: recipe.equipmentTemplate.type,
                recipe: null,
            };
        }

        // Discovered: Send full template details and actual crafting costs
        return {
            equipmentTemplateCode: templateCode,
            isDiscovered: true,
            name: recipe.equipmentTemplate.name,
            description: recipe.equipmentTemplate.description,
            rarity: recipe.equipmentTemplate.rarity,
            type: recipe.equipmentTemplate.type,
            recipe: {
                costs: recipe.costs,
            },
        };
    }

    public async craftSpecificEquipment(
        equipmentTemplateCode: string,
        userId: number,
        tx?: any,
        count = 1
    ) {
        const client = tx ?? db;
        // 1. Join equipmentTemplates and equipmentRecipes on template code
        const [recipeData] = await client
            .select({
                template: equipmentTemplates,
                recipe: equipmentRecipes,
            })
            .from(equipmentTemplates)
            .innerJoin(
                equipmentRecipes,
                eq(equipmentRecipes.equipmentTemplateCode, equipmentTemplates.code)
            )
            .where(eq(equipmentTemplates.code, equipmentTemplateCode))
            .limit(1);

        if (!recipeData) {
            throw new Error(`Crafting recipe for equipment code '${equipmentTemplateCode}' not found.`);
        }

        const { template, recipe } = recipeData;
        // Base resource costs scaled by count
        const resourceCosts: Partial<Record<typeof ResourceType[number], number>> = {
            fuel: (recipe.costs?.fuel ?? 0) * count,
            ammo: (recipe.costs?.ammo ?? 0) * count,
            steel: (recipe.costs?.steel ?? 0) * count,
            bauxite: (recipe.costs?.bauxite ?? 0) * count,
            rare_earths: (recipe.costs?.rare_earths ?? 0) * count,
            development_material: count,
        };

        // 3. Fail-fast resource verification at the service boundary
        const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(resourceCosts, userId, client);
        if (!hasEnough) {
            const missingStr = Object.entries(missing)
                .map(([res, amt]) => `${res}: ${amt}`)
                .join(", ");
            throw new Error(`Insufficient resources for this crafting batch. Missing: ${missingStr}`);
        }

        // 4. Consume costs using the typed JSONB object (ResourceCostsMap)
        await this.playerResourceService.consumeMultipleResources(resourceCosts, userId, client);

        // 5. Instantiate and insert into playerEquipment
        const [newEquipment] = await client
            .insert(playerEquipment)
            .values({
                userId: userId,
                equipmentTemplateCode: template.code,
            })
            .returning();

        return {
            ...newEquipment,
            name: template.name,
            description: template.description,
            rarity: template.rarity,
            type: template.type,
            outcome: "SUCCESS",
        };
    }
}
