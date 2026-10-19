import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { ShipCraftService } from "../services/ship-craft.service";
import { PlayerProgressionService } from "../utils/player-progression.utils";
import { PlayerDiscoveryService } from "../utils/player-discovery.utils";
import { ResourceService } from "../services/resource.service";

// 1. The core shared targeting payload for any operation tied to a specific shipyard slot
export interface BaseShipyardRequest {
    shipyardIndex: number;
}

// 2. Resource investment payload for initiating a ship construction
export interface CraftShipBody extends BaseShipyardRequest {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rareEarths: number;
}

export interface CraftShipRequest {
    Body: CraftShipBody;
}

// 3. Claim a finished ship from a shipyard slot
export interface ClaimShipRequest {
    Body: BaseShipyardRequest;
}

// 4. Instantly finish an ongoing construction in a shipyard slot (e.g., using a high-speed construction token)
export interface InstantShipConstructRequest {
    Body: BaseShipyardRequest;
}

export async function shipCraftRoutes(fastify: FastifyInstance) {
    // 1. Instantiate the dependencies here inside the plugin scope
    const progressionService = new PlayerProgressionService();
    const playerDiscoveryService = new PlayerDiscoveryService();
    const playerResourceService = new ResourceService();
    // Assuming db is accessible or imported in this file
    const craftService = new ShipCraftService(progressionService, playerDiscoveryService, playerResourceService);
    
    /**
     * POST /api/player/craft-ship
     * Initiates construction. Passes request elements down to the service validation pipeline.
     */
    fastify.post<CraftShipRequest>(
        "/api/player/craft-ship",
        { 
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    required: ['fuel', 'ammo', 'steel', 'bauxite', 'shipyardIndex'],
                    properties: {
                        fuel: { type: 'integer', minimum: 10 },
                        ammo: { type: 'integer', minimum: 10 },
                        steel: { type: 'integer', minimum: 10 },
                        bauxite: { type: 'integer', minimum: 10 },
                        rare_earths: { type: 'integer' }, // Base type check
                        // Cleanly enforces the active dock limits (0-9) at the routing level!
                        shipyardIndex: { type: 'integer', minimum: 0, maximum: 9 }
                    },
                    // If rare_earths key exists in payload, enforce minimum: 10
                    allOf: [
                        {
                            if: { required: ['rare_earths'] },
                            then: {
                                properties: {
                                    rare_earths: { type: 'integer', minimum: 10 }
                                }
                            }
                        }
                    ]
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { fuel, ammo, steel, bauxite, rareEarths=0, shipyardIndex } = request.body;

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
                const completeSlotsArray= await craftService.getShipyardsforPlayer(userId)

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
    fastify.post<InstantShipConstructRequest>(
        "/api/player/instant-construct-ship",{
            preHandler: [fastify.authenticate],
            schema:{
                body:{
                    type: 'object',
                    required: ['shipyardIndex'],
                    properties:{
                        shipyardIndex:{type:'integer', minimum:0, maximum:9}
                    }
                }
            }
        },
        async (request,reply)=>{
            const userId = request.user.id;
            const { shipyardIndex } = request.body;
            try{
                const successResult = await craftService.finishShipConstruction(userId, shipyardIndex);
                const responsePayload = {
                    success: successResult,
                    message: "New vessel construction finished.",
                };
                return responsePayload
            }
            catch (error: any){
                fastify.log.error(error, `Failed to process instant ship construction in ${shipyardIndex} for user ${userId}`);
                return reply.status(400).send({
                    error: "Instant Construct Order Denied",
                    message: error.message || "Failed to process instant ship construction request."
                });
            }
        }
    )

    /**
     * POST /api/player/claim-ship
     * Claims a finished vessel, moving it out of the queue table into the user's operational grid list.
     */
    fastify.post<ClaimShipRequest>(
        "/api/player/claim-ship",
        { 
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    required: ['shipyardIndex'],
                    properties: {
                        shipyardIndex: { type: 'integer', minimum: 0, maximum: 9 }
                    }
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { shipyardIndex } = request.body;
            console.log("Attempting to claim")
            try {
                const claimedShip = await craftService.claimCompletedVessel(userId, shipyardIndex);
                const responsePayload = {
                    success: true,
                    message: "New vessel successfully added to fleet operations ledger.",
                    ship: claimedShip.ship,
                    name: claimedShip.shipName,
                    description:claimedShip.shipDescription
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