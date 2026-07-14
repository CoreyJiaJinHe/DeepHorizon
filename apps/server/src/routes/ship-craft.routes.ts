import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { playerAccountCaps, shipyardSlot } from "../db/schema";
import { eq } from "drizzle-orm";
import { ShipCraftService } from "../services/ship-craft.service";

interface CraftShipBody {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rareEarths: number;
    shipyardIndex: number;
}

interface ClaimShipBody {
    shipyardIndex: number;
}

export async function shipCraftRoutes(fastify: FastifyInstance) {
    const craftService = new ShipCraftService();
    /**
     * POST /api/player/craft-ship
     * Initiates construction. Passes request elements down to the service validation pipeline.
     */
    fastify.post(
        "/api/player/craft-ship",
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            const userId = request.user.id;
            const { fuel, ammo, steel, bauxite, rareEarths, shipyardIndex } = request.body as CraftShipBody;

            // Enforce layout constraints before continuing processing operations
            if (shipyardIndex < 0 || shipyardIndex > 9) {
                return reply.status(400).send({
                    error: "Bad Request",
                    message: "Shipyard index must be between 0 and 10 active dock limits (0-9)."
                });
            }

            try {
                const constructionState = await craftService.startShipConstruction(userId, {
                    fuel, ammo, steel, bauxite, rareEarths, shipyardIndex
                });

                return reply.status(200).send({
                    success: true,
                    message: "Construction initialized successfully.",
                    data: constructionState
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to initialize crafting run for user ${userId}`);
                return reply.status(400).send({
                    error: "Crafting Order Denied",
                    message: error.message || "Unable to complete building setup operation context."
                });
            }
        }
    );

    /**
     * GET /api/player/shipyard-slots
     * Pulls active ship operations underway, calculating runtime time offsets dynamically.
     */
    fastify.get(
        "/api/player/shipyard-slots",
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            const userId = request.user.id;
            console.log(userId)
            try {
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


                return reply.status(200).send({
                    success: true,
                    slots: completeSlotsArray
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to fetch shipyard profile for user ${userId}`);
                return reply.status(500).send({
                    error: "Internal Server Error",
                    message: "Unable to retrieve current dock layout tracker details."
                });
            }
        }
    );

    /**
     * POST /api/player/claim-ship
     * Claims a finished vessel, moving it out of the queue table into the user's operational grid list.
     */
    fastify.post(
        "/api/player/claim-ship",
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            const userId = request.user.id;
            const { shipyardIndex } = request.body as ClaimShipBody;
            console.log("Attempting to claim")
            try {
                const claimedShip = await craftService.claimCompletedVessel(userId, shipyardIndex);
                const responsePayload = {
                    success: true,
                    message: "New vessel successfully added to fleet operations ledger.",
                    ship: claimedShip
                };

                // 2. Serialize safely by converting BigInt to standard Numbers 
                // (or to strings using .toString() if you have IDs larger than 9,007,199,254,740,991)
                const safePayload = JSON.parse(
                    JSON.stringify(responsePayload, (_, value) =>
                        typeof value === "bigint" ? Number(value) : value
                    )
                );
                return reply.status(200).send(safePayload);
            } catch (error: any) {
                fastify.log.error(error, `Failed to claim ship asset inside slot ${shipyardIndex} for user ${userId}`);
                return reply.status(400).send({
                    error: "Claim Order Denied",
                    message: error.message || "Failed to process target fleet transfer request."
                });
            }
        }
    );
}