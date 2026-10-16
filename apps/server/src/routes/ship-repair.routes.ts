import { FastifyInstance } from "fastify";
import { ResourceService } from "../services/resource.service";
import { ShipRepairService } from "../services/ship-repair.service";
// 1. The core shared payload shape used across services and database operations
export interface BaseRepairRequest {
    userId: number;
    playerShipId: number;
    dockIndex: number;
}

// 2. Used when initiating a repair (adds optional instant start flag)
export interface InitiateRepairBody extends BaseRepairRequest {
    instantRepair?: boolean;
}

// 3. Used when instantly finishing an ongoing repair in a dock
export type InstantFinishRepairBody = BaseRepairRequest;

interface RepairRouteGeneric {
    Body: InitiateRepairBody;
}

interface InstantFinishRouteGeneric {
    Body: InstantFinishRepairBody;
}

// Standardized API Documentation Schemas & Responses
const repairErrorResponses = {
    400: {
        description: 'Validation error, insufficient resources, or invalid dock state',
        type: 'object',
        properties: {
            error: { type: 'string' },
            message: { type: 'string' }
        },
        required: ['error', 'message']
    },
    500: {
        description: 'Internal server error during repair processing',
        type: 'object',
        properties: {
            error: { type: 'string' },
            message: { type: 'string' }
        },
        required: ['error', 'message']
    }
};

export async function shipRepairRoutes(fastify: FastifyInstance) {
    // 1. Instantiate the dependencies here inside the plugin scope
    const playerResourceService = new ResourceService();
    const repairService = new ShipRepairService(playerResourceService);
    /**
     * POST /api/player/repair-ship
     * Initiates repair. Passes request elements down to the service validation pipeline.
     */
    fastify.post<RepairRouteGeneric>(
        "/api/player/repair-ship",
        { 
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['Repair Docks'],
                summary: 'Initiate ship repair',
                description: 'Assigns a damaged ship to an available repair dock slot or processes an instant repair.',
                body: {
                    type: 'object',
                    required: ['playerShipId', 'dockIndex'],
                    properties: {
                        playerShipId: { type: 'integer', description: 'The unique ID of the ship in the player roster' },
                        dockIndex: { type: 'integer', minimum: 0, maximum: 9, description: 'The dock slot index (0-9)' },
                        instantRepair: { type: 'boolean', default: false, description: 'Flag to instantly complete the repair using advanced resource' }
                    }
                },
                response: {
                    200: {
                        description: 'Repair successfully initialized or completed',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        }
                    },
                    400: repairErrorResponses[400],
                    500: repairErrorResponses[500]
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { playerShipId, dockIndex, instantRepair = false } = request.body;

            try {
                const repairState = await repairService.initiateRepair({
                    userId, playerShipId, dockIndex, instantRepair
                });

                return reply.status(200).send({
                    success: true,
                    message: "Repair initialized successfully.",
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to initialize repair for user ${userId}`);
                return reply.status(400).send({
                    error: "Repair Order Denied",
                    message: error.message || "Unable to complete repair operation context."
                });
            }
        }
    );

    /**
     * GET /api/player/repair-docks-slots
     * Pulls active ship operations underway, calculating runtime time offsets dynamically.
     */
    fastify.get(
        "/api/player/repair-docks-slots",
        { 
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['Repair Docks'],
                summary: 'Get player repair docks layout',
                description: 'Pulls all active and unlocked repair dock slots, automatically settling expired repairs on read.',
                response: {
                    200: {
                        description: 'Dock slots successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            slots: {
                                type: 'array',
                                items: {
                                    type: 'object',
                                    properties: {
                                        dockIndex: { type: 'integer' },
                                        availability: { type: 'string' },
                                        playerShipId: { type: ['integer', 'null'] },
                                        shipName: { type: ['string', 'null'] },
                                        shipType: { type: ['string', 'null'] },
                                        shipCode: { type: ['string', 'null'] },
                                        level: { type: ['integer', 'null'] },
                                        startedAt: { type: ['string', 'null'] },
                                        endsAt: { type: ['string', 'null'] },
                                        isComplete: { type: 'boolean' }
                                    }
                                }
                            }
                        }
                    },
                    500: repairErrorResponses[500]
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            console.log("Attempting repair retrieval")
            try {
                const completeSlotsArray= await repairService.getRepairDocksforPlayer(userId)

                return reply.status(200).send({
                    success: true,
                    slots: completeSlotsArray
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to fetch repair docks profile for user ${userId}`);
                return reply.status(500).send({
                    error: "Internal Server Error",
                    message: "Unable to retrieve current repair docks layout tracker details."
                });
            }
        }
    );

    fastify.post<InstantFinishRouteGeneric>(
        "/api/player/repair-instant-ship",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['Repair Docks'],
                summary: 'Instantly finish an ongoing repair',
                description: 'Consumes an instant repair token to instantly complete a ship currently undergoing repairs in a dock slot.',
                body: {
                    type: 'object',
                    required: ['playerShipId', 'dockIndex'],
                    properties: {
                        playerShipId: { type: 'integer', description: 'The unique ID of the ship currently repairing' },
                        dockIndex: { type: 'integer', minimum: 0, maximum: 9, description: 'The active dock slot index' }
                    }
                },
                response: {
                    200: {
                        description: 'Repair instantly completed',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        }
                    },
                    400: repairErrorResponses[400],
                    500: repairErrorResponses[500]
                }
            }
        },
        async (request,reply)=>{
            const userId = request.user.id;
            const { playerShipId, dockIndex } = request.body;
            try{
                const successResult = await repairService.instantFinishRepair({userId, playerShipId, dockIndex});
                return reply.status(200).send({
                    success: true,
                    message: "Ship vessel repair instantly finished.",
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to process instant ship repair in dock ${dockIndex} for user ${userId}`);
                return reply.status(400).send({
                    error: "Instant Repair Order Denied",
                    message: error.message || "Failed to process instant ship repair request."
                });
            }
        }
    );
}