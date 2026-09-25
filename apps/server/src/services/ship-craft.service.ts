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
    playerDiscoveredEquipment,
    rosterEquipmentAssignments,
    playerProfiles,
    equipmentTemplates
} from '../db/schema';
import { eq, max, and, sql, lt } from 'drizzle-orm';
import { db } from '../db/client';
import { ShipType, AllResourceTypes } from '@deephorizon/shared'
export type CraftingPool = typeof craftingPoolEnum.enumValues[number];

import { PlayerDiscoveryService } from '../utils/player-discovery.utils';
import { PlayerProgressionService } from '../utils/player-progression.utils';
import { ResourceService } from './resource.service';

interface CraftingInput {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rareEarths: number;
}
export class ShipCraftService {
    constructor(
        private readonly progressionService: PlayerProgressionService, // Inject progression service
        private readonly playerDiscoveryService: PlayerDiscoveryService,
        private readonly playerResourceService: ResourceService
    ) { }

    /**
     * Entrypoint for initiating a shipyard build lock session.
     * Validates availability boundaries, calculates drop metrics, maps correct pool timings, 
     * and reserves the slot assignment inside an atomic database transaction.
     */
    public async startShipConstruction(userId: number, input: CraftingInput & { shipyardIndex: number }): Promise<any> {
        const { fuel, ammo, steel, bauxite, rareEarths = 0, shipyardIndex } = input;

        return await db.transaction(async (tx) => {
            // 1. Verify shipyard slot occupancy state within the transaction context
            const existingSlot = await tx.query.shipyardSlot.findFirst({
                where: and(
                    eq(shipyardSlot.userId, userId),
                    eq(shipyardSlot.shipyardIndex, shipyardIndex)
                )
            });

            if (existingSlot) {
                throw new Error(`Shipyard slot ${shipyardIndex} is already occupied with an active construction run.`);
            }
            // 2. Progression Gate Check: Verify modern tech capability if fifth resource is chosen
            if (rareEarths > 0) {
                const hasUnlocked = await this.progressionService.hasUnlockedRareEarths(userId);

                if (!hasUnlocked) {
                    throw new Error("Cannot use Rare Earths: Modern Era facility tier is locked or uninitialized.");
                }
            }

            // 3. Resolve the target template code via weighted pool odds calculations
            const { shipTemplateCode, durationSeconds } = await this.executeCraft(tx, { fuel, ammo, steel, bauxite, rareEarths });

            if (!shipTemplateCode) {
                throw new Error("Crafting execution failed to return a valid template code.");
            }

            const startedAt = new Date();
            const endsAt = new Date(startedAt.getTime() + durationSeconds * 1000);

            // 5. Save the calculated tracker record to your shipyard slot queue table
            const [newSlot] = await tx
                .insert(shipyardSlot)
                .values({
                    userId: userId,
                    shipTemplateCode: shipTemplateCode,
                    shipyardIndex: shipyardIndex,
                    startedAt: startedAt,
                    endsAt: endsAt
                })
                .returning();

            return {
                shipyardIndex: newSlot.shipyardIndex,
                startedAt: newSlot.startedAt,
                endsAt: newSlot.endsAt,
                displayDurationSeconds: durationSeconds
            };
        });
    }

    public async finishShipConstruction(userId: number, shipyardIndex: number): Promise<{ result: boolean }> {
        console.log("Attempting to finish construction early.")
        const result = await db.transaction(async (tx) => {
            // 1. Verify the shipyard slot exists
            const existingSlot = await tx.query.shipyardSlot.findFirst({
                where: and(
                    eq(shipyardSlot.userId, userId),
                    eq(shipyardSlot.shipyardIndex, shipyardIndex)
                )
            });

            if (!existingSlot) {
                throw new Error(`No active construction found in shipyard slot ${shipyardIndex}.`);
            }

            // Check if construction is already finished
            if (existingSlot.endsAt && new Date(existingSlot.endsAt) <= new Date()) {
                throw new Error(`Ship construction in slot ${shipyardIndex} is already completed.`);
            }

            // 2. Check for required resources
            const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(
                { instant_construction: 1 },
                userId,
                tx
            );
            if (!hasEnough) {
                throw new Error(`Player ${userId} does not have enough instant construction materials.`);
            }

            // 3. Consume resource and update completion time
            const consume = await this.playerResourceService.consumeResource('instant_construction', 1, { id: userId }, tx);

            if (consume) {
                await tx
                    .update(shipyardSlot)
                    .set({
                        endsAt: new Date(),
                    })
                    .where(
                        and(
                            eq(shipyardSlot.userId, userId),
                            eq(shipyardSlot.shipyardIndex, shipyardIndex)
                        )
                    );
            }

            return {
                result: consume,
            };
        });

        return result;
    }

    /**
     * Assesses a finished construction lock, cleans up temporary shipyard rows, and materializes 
     * the product into the user's operational roster via your existing internal factory methods.
     */
    public async claimCompletedVessel(userId: number, shipyardIndex: number): Promise<{ ship: any, shipName: string, shipDescription: string }> {
        return await db.transaction(async (tx) => {
            // 1. Locate the precise shipyard row matching parameters
            const slotRecord = await tx.query.shipyardSlot.findFirst({
                where: and(
                    eq(shipyardSlot.userId, userId),
                    eq(shipyardSlot.shipyardIndex, shipyardIndex)
                )
            });

            if (!slotRecord) {
                throw new Error(`No ship construction record found inside shipyard slot index: ${shipyardIndex}`);
            }

            // 2. Halt collection if current runtime timeframes have not completely lapsed
            if (slotRecord.endsAt.getTime() > Date.now()) {
                throw new Error(`Construction is still underway for this hull profile line.`);
            }

            // 3. Clear the row block out of temporary state tracking tables to free up slot indexes
            await tx
                .delete(shipyardSlot)
                .where(and(
                    eq(shipyardSlot.userId, userId),
                    eq(shipyardSlot.shipyardIndex, shipyardIndex)
                ));

            // 4. Safely forward processing downstream to your primary instantiation module
            const newlyAcquiredRosterShip = await this.acquireShipForPlayer(tx, userId, slotRecord.shipTemplateCode);

            return newlyAcquiredRosterShip;
        });
    }

    /**
             * --- TWO-TIER CRAFTING RESOLUTION ENGINE SUMMARY ---
             * 
             * ==========================================
             * TIER 1: THE SHIP CLASS / LINE RESOLUTION
             * ==========================================
             * 1. BASE WEIGHTS: Every craftable family is evaluated via a singular representative 
             *    ship template row in the targeted pool, starting with an explicit `baseWeight`. 
             *    - Mass-produced hull classes use standard weights (e.g., 100).
             *    - Rare standalone outliers / single-hull lines use choked weights (e.g., 10) 
             *      to compress their baseline footprint and maintain progression rarity.
             * 
             * 2. VARIANCE SCALING: Incorporates automated dynamic penalties based on player resource density
             *    versus the class's targeted investment zone to guide crafting results toward intended tiers:
             *    matchFactor = Max(0.05, 1 - (Abs(playerTotal - shipTarget) / shipTarget) * 1.5)
             * 
             * 3. COMPOUNDING BIASES: Validates and filters active `shipCraftingBiases` rows. Qualifying
             *    multipliers apply sequentially via integer math to scale the family's presence:
             *    finalWeight = (finalWeight * biasMultiplier) / 100
             * 
             * 4. POOL SELECTION IMPACT: Adjusted weights do not dictate flat percentage probabilities. 
             *    Instead, they scale the entire Class Line's "slice of the pie" relative to the collective 
             *    total weight of all competing classes in the active pool.
             * 
             * ==========================================
             * TIER 2: THE UNIFORM VARIANT SUB-ROLL
             * ==========================================
             * 5. VARIANT NORMALIZATION: Once a Class Line is successfully selected by the Tier 1 roll,
             *    the engine dynamically scans the `shipTemplates` registry to fetch all individual hull 
             *    variants sharing that `shipClass` name string.
             * 
             * 6. PROGRESSION GUARDRAIL: A uniform random sub-roll is performed across the isolated variant 
             *    array. This explicitly prevents massive historical classes from choking out the global pool,
             *    while simultaneously normalizing duplicate drop rates across all classes to maintain a stable 
             *    Limit Break (LB) economy.
             */
    public async executeCraft(tx: any, input: CraftingInput) {
        const { fuel, ammo, steel, bauxite, rareEarths } = input;
        const playerResourceTotal = fuel + ammo + steel + bauxite;
        // 1. Find out which pool they hit based on the math matrix
        const targetedPool = ShipCraftService.evaluateCraftingPool(input);

        // 2. Fetch all ships assigned to that pool
        const allPoolMembers = await db.query.shipPoolAssignments.findMany({
            where: eq(shipPoolAssignments.pool, targetedPool),
            with: {
                // Drizzle handles the join under the hood and groups them cleanly
                biases: true,
                template: true // Pulling the template to read its existing 'shipClass' string
            }
        });

        // Split tracking boundary: Isolate Modern vs. Standard pools via 'rare_earths' bias presence
        const poolMembers = allPoolMembers.filter((member: any) => {
            const isModernShip = member.biases.some((b: any) => b.resourceType === 'rare_earths');
            return rareEarths > 0 ? isModernShip : !isModernShip;
        });

        if (poolMembers.length === 0) {
            throw new Error(`No ships configured in the ${rareEarths > 0 ? "Modern" : "Standard"} context for the ${targetedPool} pool!`);
        }

        // 3. Compute dynamic weights directly over the structured relational object array
        // 3. Compute dynamic weights with mathematical penalty matching
        let totalWeight = 0;
        const dynamicClassRoster = poolMembers.map((member) => {
            let finalWeight = member.baseWeight; // e.g., 100
            // Extract targetResourceTotal directly out of the joined assignments structure
            const shipTarget = member.targetResourceTotal ?? 200;

            // Calculate the absolute variance ratio between player input and ship tier
            // Perfect match = 1.0. Under-investing or massive over-investing drops this score.
            const variance = Math.abs(playerResourceTotal - shipTarget) / shipTarget;

            // Apply a smooth scaling penalty based on variance
            // If variance is high, weight is squashed down significantly
            const matchFactor = Math.max(0.05, 1 - variance * 1.5);
            finalWeight = finalWeight * matchFactor;

            // 4. Process traditional resource biases (ratios/specific item tilts)
            // Filter the pre-joined biases in memory to find the ones the player actually qualified for
            const activeBiases = member.biases.filter((bias: any) => {
                if (bias.resourceType === 'fuel' && fuel >= bias.resourceThreshold) return true;
                if (bias.resourceType === 'ammo' && ammo >= bias.resourceThreshold) return true;
                if (bias.resourceType === 'steel' && steel >= bias.resourceThreshold) return true;
                if (bias.resourceType === 'bauxite' && bauxite >= bias.resourceThreshold) return true;
                if (bias.resourceType === 'rare_earths' && rareEarths >= bias.resourceThreshold) return true;
                return false;
            });

            // Apply all qualifying bias modifiers sequentially
            for (const bias of activeBiases) {
                finalWeight = (finalWeight * bias.biasMultiplier) / 100;
            }

            totalWeight += finalWeight;
            return {
                shipTemplateCode: member.shipTemplateCode,
                shipClass: member.template.shipClass,
                craftDurationSeconds: member.craftDurationSeconds,
                finalWeight
            };
        });

        // Execute Tier 1 Roll
        let roll = Math.floor(Math.random() * totalWeight);
        let selectedNode = dynamicClassRoster[0];

        for (const node of dynamicClassRoster) {
            roll -= node.finalWeight;
            if (roll < 0) {
                selectedNode = node;
                break;
            }
        }
        // ==========================================
        // TIER 2: UNIFORM VARIANT SUB-ROLL
        // ==========================================
        let finalSelectedCode = selectedNode.shipTemplateCode;

        // If the representative ship has a class name, fetch all sibling hulls from shipTemplates
        if (selectedNode.shipClass) {
            const sisterShips = await db.query.shipTemplates.findMany({
                where: and(
                    eq(shipTemplates.shipClass, selectedNode.shipClass),
                    eq(shipTemplates.isBaseForm, true) // Only grab un-upgraded base hulls
                )
            });

            if (sisterShips.length > 0) {
                // Pick a uniform random variant to preserve duplicate math
                const variantIndex = Math.floor(Math.random() * sisterShips.length);
                finalSelectedCode = sisterShips[variantIndex].code;
            }
        }
        return {
            shipTemplateCode: finalSelectedCode,
            durationSeconds: selectedNode.craftDurationSeconds
        };
    }

    public static evaluateCraftingPool(input: Required<CraftingInput>): CraftingPool {
        const { fuel, ammo, steel, bauxite, rareEarths } = input;
        const total = fuel + ammo + steel + bauxite;

        // --- TIER 2: MODERN INJECTION LOOP ---
        if (rareEarths > 0) {
            // Modern Capital: 
            if (rareEarths >= 300 && ammo > 500 && steel > 500 && total >= 1500) {
                return "capital";
            }

            // Modern Aviation: Nuclear / Supercarriers
            if (rareEarths >= 300 && bauxite > 400 && fuel > 300) {
                return "aviation";
            }
            // Modern Heavy: CGs (Guided Missile Cruisers)
            if (rareEarths >= 200 && steel > 400 && ammo > 400) {
                return "heavy";
            }

            // Modern Light: Escorts / Frigates / DDGs
            if (rareEarths >= 80 && steel > bauxite && fuel > bauxite && bauxite < 150) {
                return "light";
            }
            return "misc";
        }

        // Rule 1: Under 300 total resources is a guaranteed Light pool
        if (total < 300) {
            return "light";
        }



        // Rule 2 - Resource Specific Specializations (Mid-Tier)
        if (bauxite >= 150 && fuel >= 150 && total < 700) {
            return "aviation";
        }
        if (steel >= 150 && ammo >= 150 && total < 700) {
            return "heavy";
        }

        // Rule 3: Tier 1 - Over 500 in steel, ammo, OR bauxite yields Capital
        if (total >= 700) {
            if (steel >= 500 || ammo >= 500 || bauxite >= 400) {
                return "capital";
            }
            // If they spent 700+ total resources but didn't hit a specific high threshold, 
            // it defaults to capital as a high-investment safety net.
            return "capital";
        }



        // Rule 4: Perfect Balance check (e.g., 300/300/300/300 or 150/150/150/150)
        if (fuel === ammo && ammo === steel && steel === bauxite) {
            return "misc";
        }

        // Fallback for everything else over 100 that didn't trigger specific flags
        return "misc";
    }

    /**
     * Calculates and reserves the next sequential, player-scoped ship ID.
     * 
     * Uses a hybrid "self-healing" approach to transition safely without a database migration:
     * 1. Atomically increments and reads the user's profile counter (`nextShipId`).
     * 2. Checks the actual roster to find the next available ID (`max(playerShipId) + 1`).
     * 3. Selects the higher of the two to guarantee no ID collisions for legacy players.
     * 4. Lazily backfills/syncs the profile counter if the roster value was higher.
     * 
     * @param tx The active database transaction context.
     * @param playerID The unique ID of the player.
     * @returns The guaranteed unique, sequential ship ID for this player.
     */
    private async calculateHighestPlayerShipID(tx: any, playerID: number): Promise<number> {
        // 1. Get the next ID from the profile counter
        const [profile] = await tx
            .update(playerProfiles)
            .set({ nextShipId: sql`${playerProfiles.nextShipId} + 1` })
            .where(eq(playerProfiles.userId, playerID))
            .returning({ currentId: playerProfiles.nextShipId });

        const counterNextId = profile.currentId;

        // 2. Get the next ID from the actual roster
        const highestShip = await tx
            .select({ currentMax: max(rosterEntries.playerShipId) })
            .from(rosterEntries)
            .where(eq(rosterEntries.userId, playerID));

        const rosterNextId = (highestShip[0]?.currentMax ?? 0) + 1;

        // 3. Whichever is higher wins!
        const finalNewShipId = Math.max(counterNextId, rosterNextId);

        // 4. "Lazy Backfill" - If the roster was higher, we sync the profile counter 
        // so we never have to rely on the slow roster query for this player again!
        if (rosterNextId > counterNextId) {
            await tx
                .update(playerProfiles)
                .set({ nextShipId: finalNewShipId })
                .where(eq(playerProfiles.userId, playerID));
        }
        return finalNewShipId
    }
    /**
     * Calculates the bonus HP cap for a given ship type based on its weight/size class.
     * This value represents the maximum extra HP a ship can gain beyond its base max HP.
     *
     * @param shipType The ship type identifier
     * @returns The bonus HP cap value to add to base max HP
     */
    public determineHPCap(shipType: ShipType): number {
        switch (shipType) {
            case 'ironclad':
            case 'torpedo_boat':
            case 'coastal':
            case 'corvette':
            case 'auxiliary':
            case 'decoy_ship':
            case 'cargo_ship':
            case 'icebreaker':
            case 'fleet_oiler':
            case 'troop_transport':
            case 'repair_ship':
            case 'reefer':
                return 2;

            case 'destroyer':
            case 'destroyer_escort':
            case 'frigate':
            case 'submarine':
            case 'nuclear_submarine':
            case 'submarine_tender':
                return 3;
            case 'seaplane_tender':
                return 4;

            case 'protected_cruiser':
            case 'light_cruiser':
            case 'heavy_cruiser':
                return 5;

            case 'guided_missile_cruiser':
            case 'guided_missile_destroyer':
                return 5

            case 'light_aircraft_carrier':
                return 7;

            case 'battlecruiser':
            case 'aircraft_carrier':
                return 8;

            case 'battleship':
            case 'modern_aircraft_carrier':
                return 10;

            default: {
                // TypeScript exhaustive check to ensure all SHIP_TYPE values are handled
                const _exhaustiveCheck: never = shipType;
                return 1; // Default fallback
            }
        }
    }

    /**
     * Instantiates a ship template into a user's active game roster.
     * Transfers baseline template stats into state instances and configures material upgrade properties.
     */
    public async acquireShipForPlayer(tx: any, userId: number, shipTemplateCode: string) {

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

        const description = template.description
        const name = template.name

        // 2. Compute the next sequential human-readable identifier for this player's fleet profile
        const nextPlayerShipID = await this.calculateHighestPlayerShipID(tx, userId);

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

                // --- Dynamic Airplane Management ---
                // Initial current/max are set identical to template baseline
                currentAirplaneCount: template.airplaneCount,
                maxAirplaneCount: template.airplaneCount,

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
            await this.playerDiscoveryService.discoverEquipmentBatch(
                tx,
                userId,
                Array.from(codesToDiscover)
            );
        }
        return { 'ship': insertedShip, 'shipName': name, 'shipDescription': description };
    };

    public async getShipyardsforPlayer(userId: number) {
        // 1. Fetch player account capacities to calculate total allowed slots
        const accountCaps = await db.query.playerAccountCaps.findFirst({
            where: eq(playerAccountCaps.userId, userId) // Fixed: changed from shipyardSlot.userId
        });

        // Fallback to base values if no specific caps row exists yet
        const baseSlots = accountCaps?.shipyardBuildBaseSlots ?? 1; // adjust default base as needed
        const bonusSlots = accountCaps?.shipyardBuildBonusSlots ?? 0;

        // Total unlocked slots clamped to a maximum of 10
        const maxUnlockedSlots = Math.min(baseSlots + bonusSlots, 10);

        // 2. Fetch the slots currently in use
        const activeSlots = await db.query.shipyardSlot.findMany({
            where: eq(shipyardSlot.userId, userId)
        });

        // Key the active slots by index for $O(1)$ lookups while building the array
        const activeSlotsMap = new Map<number, typeof activeSlots[number]>(
            activeSlots.map(slot => [slot.shipyardIndex, slot])
        );

        const now = Date.now();
        const totalSlotsCount = 10;
        const completeSlotsArray = [];

        // 3. Build a deterministic array of exactly 10 slots
        for (let index = 0; index < totalSlotsCount; index++) {
            const isUnlocked = index < maxUnlockedSlots;

            // Pure number lookup (no string coercion needed)
            const activeBuilding = activeSlotsMap.get(index);

            let availability = 'locked';
            let shipTemplateCode = null;
            let startedAt = null;
            let endsAt = null;
            let displayDurationSeconds = 0;
            let isComplete = false;

            if (isUnlocked) {
                if (activeBuilding) {
                    availability = 'occupied'; // Matches frontend's expected status

                    const remainingMs = activeBuilding.endsAt.getTime() - now;

                    shipTemplateCode = activeBuilding.shipTemplateCode;
                    startedAt = activeBuilding.startedAt;
                    endsAt = activeBuilding.endsAt;
                    isComplete = remainingMs <= 0;
                    displayDurationSeconds = remainingMs > 0 ? Math.floor(remainingMs / 1000) : 0;
                } else {
                    availability = 'available';
                }
            }

            // Flatten properties directly on the object as expected by the frontend layout
            completeSlotsArray.push({
                shipyardIndex: index,
                availability,
                shipTemplateCode,
                startedAt,
                endsAt,
                displayDurationSeconds,
                isComplete
            });
        }
        return completeSlotsArray
    }
}
