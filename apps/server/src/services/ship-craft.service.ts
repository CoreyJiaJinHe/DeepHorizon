import { shipPoolAssignments, rosterEntries, shipTemplates, craftingPoolEnum, shipyardSlot, shipTemplateEquipmentSlots, playerEquipment, rosterEquipmentAssignments } from '../db/schema';
import { eq, max, and, sql } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client

export type CraftingPool = typeof craftingPoolEnum.enumValues[number];

interface CraftingInput {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
}
export class ShipCraftService {
    /**
     * Entrypoint for initiating a shipyard build lock session.
     * Validates availability boundaries, calculates drop metrics, maps correct pool timings, 
     * and reserves the slot assignment inside an atomic database transaction.
     */
    public async startShipConstruction(userId: number, input: CraftingInput & { shipyardIndex: number }): Promise<any> {
        const { fuel, ammo, steel, bauxite, shipyardIndex } = input;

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

            // 2. Resolve the target template code via weighted pool odds calculations
            const chosenTemplateCode = await this.executeCraft(tx, { fuel, ammo, steel, bauxite });

            if (!chosenTemplateCode) {
                throw new Error("Crafting execution failed to return a valid template code.");
            }
            // 3. Fetch the assigned config record directly to acquire your pre-calculated seed duration
            const poolAssignment = await tx.query.shipPoolAssignments.findFirst({
                where: eq(shipPoolAssignments.shipTemplateCode, chosenTemplateCode)
            });

            if (!poolAssignment) {
                throw new Error(`Rolled template code '${chosenTemplateCode}' is missing a valid pool assignment layout configuration.`);
            }

            const durationSeconds = poolAssignment.craftDurationSeconds;
            const startedAt = new Date();
            const endsAt = new Date(startedAt.getTime() + durationSeconds * 1000);

            // 4. Save the calculated tracker record to your shipyard slot queue table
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

    public async executeCraft(tx: any, input: CraftingInput) {
        const { fuel, ammo, steel, bauxite } = input;
        // 1. Find out which pool they hit based on the math matrix
        const targetedPool = ShipCraftService.evaluateCraftingPool(input);

        // 2. Fetch all ships assigned to that pool
        const poolMembers = await db.query.shipPoolAssignments.findMany({
            where: eq(shipPoolAssignments.pool, targetedPool),
            with: {
                // Drizzle handles the join under the hood and groups them cleanly
                biases: true
            }
        });

        if (poolMembers.length === 0) {
            throw new Error(`No ships configured in the ${targetedPool} pool!`);
        }

        // 3. Compute dynamic weights directly over the structured relational object array
        /**
         * --- CRAFTING BIAS SYSTEM SUMMARY ---
         * 1. BASE WEIGHTS: Every ship in a targeted pool starts with a baseWeight (default: 100).
         * 2. FILTERING: The service filters `shipCraftingBiases` rows matching player resource inputs.
         * 3. COMPOUNDING: Active biases multiply sequentially using integer math:
         * finalWeight = (finalWeight * biasMultiplier) / 100
         * 4. IMPACT: Multipliers do not grant flat percentage chances. Instead, they expand 
         * the ship's individual "slice of the pie" relative to the total pool weight.
         */
        let totalWeight = 0;
        const dynamicRoster = poolMembers.map((member) => {
            let finalWeight = member.baseWeight;

            // Filter the pre-joined biases in memory to find the ones the player actually qualified for
            const activeBiases = member.biases.filter((bias) => {
                if (bias.resourceType === 'fuel' && fuel >= bias.resourceThreshold) return true;
                if (bias.resourceType === 'ammo' && ammo >= bias.resourceThreshold) return true;
                if (bias.resourceType === 'steel' && steel >= bias.resourceThreshold) return true;
                if (bias.resourceType === 'bauxite' && bauxite >= bias.resourceThreshold) return true;
                return false;
            });

            // Apply all qualifying bias modifiers sequentially
            for (const bias of activeBiases) {
                finalWeight = (finalWeight * bias.biasMultiplier) / 100;
            }

            totalWeight += finalWeight;
            return { shipTemplateCode: member.shipTemplateCode, finalWeight };
        });

        // 4. Standard weighted random selection loop
        let roll = Math.floor(Math.random() * totalWeight);

        for (const member of dynamicRoster) {
            roll -= member.finalWeight;
            if (roll < 0) {
                return member.shipTemplateCode;
            }
        }
        return dynamicRoster[0].shipTemplateCode;
    }

    public static evaluateCraftingPool(input: CraftingInput): CraftingPool {
        const { fuel, ammo, steel, bauxite } = input;
        const total = fuel + ammo + steel + bauxite;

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
