import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { PlayerFleetService } from "../services/fleet.service";
import { PlayerRosterService } from '../services/player-roster.service';

interface BaseShipRefitRequest {
    targetShipId: number;
}
interface PlayerShipEquipmentRefitRequest extends BaseShipRefitRequest {
    playerEquipmentId: number;
    toSlotIndex: number;         // Equipment Slot index on ship
}

interface PlayerShipRefitRequest {
    Body: PlayerShipEquipmentRefitRequest
}
interface PlayerShipModernizationRequest {
    Body: {
        BaseShipRefitRequest: number,
        consumedShipIds: number[];
    }
}
interface PlayerShipLimitBreakRequest {
    Body: {
        BaseShipRefitRequest: number,
        consumedShipId: number;
    }
}
interface PlayerShipHangarExpansionRequest {
    Body: BaseShipRefitRequest
}

interface PlayerShipPlaneReallocationRequest {
    Body: {
        BaseShipRefitRequest: number;
        slotIndexShipAllocation: number[];
    }
}

export async function playerShipRefitRoutes(fastify: FastifyInstance) {
    const playerRosterService = new PlayerRosterService()
    const playerFleetService = new PlayerFleetService(playerRosterService)

    fastify.post<PlayerShipRefitRequest>(
        "api/player/ship-refit-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetShipId: { type: 'number' },
                        playerEquipmentId: { type: 'number' },
                        toSlotIndex: { type: 'number' }
                    },
                    required: ['targetShipId', 'playerEquipmentId', 'toSlotIndex']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                return reply.send({
                    success: true,
                });
            } catch (err: any) {
                request.log.error(err);

                // Handle known business rule errors
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to update ship configuration.",
                });

            }
        }
    )


    fastify.post<PlayerShipModernizationRequest>(
        "api/player/ship-modernization-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetShipId: { type: 'number' },
                        consumedShipIds: {
                            type: 'array', items: {
                                type: "integer"
                            }
                        },
                    },
                    required: ['targetShipId', 'consumedShipIds']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                return reply.send({
                    success: true,
                });
            } catch (err: any) {
                request.log.error(err);

                // Handle known business rule errors
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to modernize ship.",
                });

            }
        }
    )

    fastify.post<PlayerShipLimitBreakRequest>(
        "api/player/ship-limit-break-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetShipId: { type: 'number' },
                        consumedShipId: { type: 'number' },
                    },
                    required: ['targetShipId', 'consumedShipId']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                return reply.send({
                    success: true,
                });
            } catch (err: any) {
                request.log.error(err);

                // Handle known business rule errors
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to modernize ship.",
                });

            }
        }
    )

    fastify.post<PlayerShipHangarExpansionRequest>(
        "api/player/ship-hangar-expansion-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetShipId: { type: 'number' },
                    },
                    required: ['targetShipId']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                return reply.send({
                    success: true,
                });
            } catch (err: any) {
                request.log.error(err);

                // Handle known business rule errors
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to enlarge hangar size.",
                });

            }
        }
    )

    fastify.post<PlayerShipPlaneReallocationRequest>(
        "api/player/ship-plane-reallocation-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetShipId: { type: 'number' },
                        slotIndexShipAllocation: {
                            type: 'array', items: {
                                type: "integer"
                            }
                        }
                    },
                    required: ['targetShipId', 'slotIndexShipAllocation']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                return reply.send({
                    success: true,
                });
            } catch (err: any) {
                request.log.error(err);

                // Handle known business rule errors
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to reallocate planes.",
                });

            }
        }
    )

}