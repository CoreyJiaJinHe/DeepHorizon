import {
    shipPoolAssignments,
    rosterEntries,
    shipTemplates,
    craftingPoolEnum,
    shipyardSlot,
    shipTemplateEquipmentSlots,
    playerBaseFacilities,
    playerEquipment,
    rosterEquipmentAssignments
} from '../db/schema';
import { eq, max, and, sql } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client

export type CraftingPool = typeof craftingPoolEnum.enumValues[number];

interface CraftingInput {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rareEarths: number;
}
export class ShipCraftService {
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
                const facility = await tx.query.playerBaseFacilities.findFirst({
                    where: and(
                        eq(playerBaseFacilities.userId, userId),
                        eq(playerBaseFacilities.facilityType, "rare_earth_refinery")
                    )
                });

                if (!facility || facility.level < 1) {
                    throw new Error("Cannot use Rare Earths: Modern Era facility tier is locked or uninitialized.");
                }
            }

            // 3. Resolve the target template code via weighted pool odds calculations
            const chosenTemplateCode = await this.executeCraft(tx, { fuel, ammo, steel, bauxite, rareEarths });

            if (!chosenTemplateCode) {
                throw new Error("Crafting execution failed to return a valid template code.");
            }
            // 4. Fetch the assigned config record directly to acquire your pre-calculated seed duration
            const poolAssignment = await tx.query.shipPoolAssignments.findFirst({
                where: eq(shipPoolAssignments.shipTemplateCode, chosenTemplateCode)
            });

            if (!poolAssignment) {
                throw new Error(`Rolled template code '${chosenTemplateCode}' is missing a valid pool assignment layout configuration.`);
            }

            const durationSeconds = poolAssignment.craftDurationSeconds;
            const startedAt = new Date();
            const endsAt = new Date(startedAt.getTime() + durationSeconds * 1000);

            // 5. Save the calculated tracker record to your shipyard slot queue table
            const [newSlot] = await tx
                .insert(shipyardSlot)
                .values({
                    userId: userId,
                    shipTemplateCode: chosenTemplateCode,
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

    /**
     * Assesses a finished construction lock, cleans up temporary shipyard rows, and materializes 
     * the product into the user's operational roster via your existing internal factory methods.
     */
    public async claimCompletedVessel(userId: number, shipyardIndex: number): Promise<any> {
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
                where: eq(shipTemplates.shipClass, selectedNode.shipClass)
            });

            if (sisterShips.length > 0) {
                // Pick a uniform random variant to preserve duplicate math
                const variantIndex = Math.floor(Math.random() * sisterShips.length);
                finalSelectedCode = sisterShips[variantIndex].code;
            }
        }
        return finalSelectedCode;

        // // 4. Standard weighted random selection loop
        // let roll = Math.floor(Math.random() * totalWeight);

        // for (const member of dynamicRoster) {
        //     roll -= member.finalWeight;
        //     if (roll < 0) {
        //         return member.shipTemplateCode;
        //     }
        // }
        // return dynamicRoster[0].shipTemplateCode;
    }

    public static evaluateCraftingPool(input: Required<CraftingInput>): CraftingPool {
        const { fuel, ammo, steel, bauxite, rareEarths } = input;
        const total = fuel + ammo + steel + bauxite;

        // --- TIER 2: MODERN INJECTION LOOP ---
        if (rareEarths > 0) {
            // Modern Light: Escorts / Frigates / DDGs
            if (fuel > steel && fuel > bauxite && bauxite < 200) {
                return "light";
            }
            // Modern Aviation: Nuclear / Supercarriers
            if (bauxite > 400 && fuel > 300) {
                return "aviation";
            }
            // Modern Heavy: CGs (Guided Missile Cruisers)
            if (steel > 400 && ammo > 400) {
                return "heavy";
            }
            // Modern Capital: SSNs / SSBNs (Nuclear Submarines)
            if (rareEarths > 300 && ammo > 500) {
                return "capital";
            }
            return "misc";
        }

        // Rule 1: Under 100 total resources is a guaranteed Light pool
        if (total < 100) {
            return "light";
        }

        // Rule 2: Tier 1 - Over 500 in steel, ammo, OR bauxite yields Capital
        if (steel > 500 || ammo > 500 || bauxite > 500) {
            return "capital";
        }

        // Rule 3: Tier 2 - Resource Specific Thresholds (> 100)
        // Note: If they trigger both, you can decide priority, here Aviation takes priority over Heavy
        if (bauxite > 100) {
            return "aviation";
        }
        if (steel > 100 && ammo > 100) {
            return "heavy";
        }

        // Rule 4: Perfect Balance check (e.g., 300/300/300/300 or 150/150/150/150)
        if (fuel === ammo && ammo === steel && steel === bauxite) {
            return "misc";
        }

        // Fallback for everything else over 100 that didn't trigger specific flags
        return "misc";
    }

    /**
     * Calculates the next sequential player-scoped ship ID for a specific user.
     * Guarantees that playerShipId increments natively per user.
     */
    private async calculateHighestPlayerShipID(tx: any, playerID: number): Promise<number> {
        const highestShip = await tx
            .select({ currentMax: max(rosterEntries.playerShipId) })
            .from(rosterEntries)
            .where(eq(rosterEntries.userId, playerID));

        return (highestShip[0]?.currentMax ?? 0) + 1;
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
                    rosterEntryId: insertedShip.id, // Direct DB primary key pointer references
                    playerShipId: insertedShip.playerShipId, // Composite block component 2 (or nextPlayerShipID)
                    slotIndex: slot.slotIndex,       // Preserves the historical index layout (0, 1, 2, etc.)
                    playerEquipmentId: newGearInstance.id
                });
        }
        return insertedShip;
    };
}
