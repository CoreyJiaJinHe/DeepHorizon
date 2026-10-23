import { FastifyInstance } from "fastify";
import { ResourceService } from "../services/resource.service";
import { ShipResupplyService } from "../services/ship-resupply.service";
// 1. The core shared payload shape used across services and database operations
const resupplyTypes = [
    "ammo",
    "fuel",
    "aircraft"
] as const;
export interface BaseResupplyRequest {
    userId: number;
    targetPlayerShipIds: number[];
    resupplyType: (typeof resupplyTypes[number])[];
}

interface ResupplyRouteGeneric {
    Body: BaseResupplyRequest;
}

// Standardized API Documentation Schemas & Responses
const resupplyErrorResponses = {
    400: {
        description: 'Validation error, insufficient resources, or invalid targets',
        type: 'object',
        properties: {
            error: { type: 'string' },
            message: { type: 'string' }
        },
        required: ['error', 'message']
    },
    500: {
        description: 'Internal server error during resupply processing',
        type: 'object',
        properties: {
            error: { type: 'string' },
            message: { type: 'string' }
        },
        required: ['error', 'message']
    }
};

export async function shipResupplyRoutes(fastify: FastifyInstance) {
    // 1. Instantiate the dependencies here inside the plugin scope
    const playerResourceService = new ResourceService();
    const resupplyService = new ShipResupplyService(playerResourceService);

    /**
     * POST /api/player/resupply
     * Initiates fleet or ship resupply processing.
     */
    fastify.post<ResupplyRouteGeneric>(
        "/api/player/resupply",
        { 
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['Resupply Docks'],
                summary: 'Initiate ship resupply',
                description: 'Processes resource consumption and resupplies ammunition, fuel, and/or aircraft for target ships.',
                body: {
                    type: 'object',
                    required: ['targetPlayerShipIds', 'resupplyType'],
                    properties: {
                        targetPlayerShipIds: { 
                            type: 'array', 
                            items: { type: 'integer' }, 
                            description: 'The array of playerShipIds in the player roster' 
                        },
                        resupplyType: { 
                            type: 'array', 
                            items: { 
                                type: 'string', 
                                enum: [...resupplyTypes] 
                            }, 
                            description: 'The types of resupply requested' 
                        },
                    }
                },
                response: {
                    200: {
                        description: 'Resupply successfully completed',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        }
                    },
                    400: resupplyErrorResponses[400],
                    500: resupplyErrorResponses[500]
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { targetPlayerShipIds, resupplyType } = request.body;

            try {
                const result = await resupplyService.processResupplyRequest({
                    userId, targetPlayerShipIds, resupplyType
                });

                return reply.status(200).send({
                    success: true,
                    message: "Resupply completed successfully.",
                    consumed: result.consumed,
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to process resupply for user ${userId}`);
                return reply.status(400).send({
                    error: "Resupply Order Denied",
                    message: error.message || "Unable to complete resupply operation context."
                });
            }
        }
    );
}