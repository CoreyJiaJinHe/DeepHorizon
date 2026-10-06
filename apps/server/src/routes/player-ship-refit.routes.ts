import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { PlayerFleetService } from "../services/fleet.service";
import { PlayerRosterService } from '../services/player-roster.service';
import {ResourceService} from '../services/resource.service'
import {PlayerShipRefitService} from '../services/player-ship-refit.service'
interface BaseShipRefitRequest {
    targetPlayerShipId: number;
}

// Refit / Equipment actions (A through F)
interface PlayerShipEquipmentRefitRequest extends BaseShipRefitRequest {
    incomingPlayerEquipmentId?: number | null;
    targetSlotIndex?: number | null;
    isStripShip?: boolean;
}

export interface PlayerShipRefitRequest {
    Body: PlayerShipEquipmentRefitRequest;
}

// Modernization
interface PlayerShipModernizationBody extends BaseShipRefitRequest {
    targetPlayerFodderShipIds: number[];
    isLuckMode?: boolean;
    unequipFirst?:boolean;
}

export interface PlayerShipModernizationRequest {
    Body: PlayerShipModernizationBody;
}

// Limit Break
interface PlayerShipLimitBreakBody extends BaseShipRefitRequest {
    consumedShipId: number;
}

export interface PlayerShipLimitBreakRequest {
    Body: PlayerShipLimitBreakBody;
}

// Hangar Expansion
export interface PlayerShipHangarExpansionRequest {
    Body: BaseShipRefitRequest;
}

// Plane Reallocation
interface PlayerShipPlaneReallocationBody extends BaseShipRefitRequest {
    slotAllocations: Record<number, number>;
}

export interface PlayerShipPlaneReallocationRequest {
    Body: PlayerShipPlaneReallocationBody;
}

export async function playerShipRefitRoutes(fastify: FastifyInstance) {
    const playerRosterService = new PlayerRosterService()
    const playerResourceService = new ResourceService()
    const refitService = new PlayerShipRefitService(playerRosterService, playerResourceService)

    // 1. SHIP REFIT REQUEST (Scenarios A - F)
    fastify.post<PlayerShipRefitRequest>(
        "/api/player/ship-refit-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number' },
                        incomingPlayerEquipmentId: { type: ['number', 'null'] },
                        targetSlotIndex: { type: ['number', 'null'] },
                        isStripShip: { type: 'boolean' }
                    },
                    required: ['targetPlayerShipId']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { targetPlayerShipId, incomingPlayerEquipmentId, targetSlotIndex, isStripShip } = request.body;

            try {
                const result = await refitService.processEquipmentAction(
                    null, // Transaction created inside processEquipmentAction
                    userId,
                    targetPlayerShipId,
                    {
                        incomingPlayerEquipmentId: incomingPlayerEquipmentId ?? null,
                        targetSlotIndex: targetSlotIndex ?? null,
                        isStripShip: isStripShip ?? false
                    }
                );
                
                console.log("Refit action:", result)
                return reply.send({
                    success: true,
                    data: result
                });
            } catch (err: any) {
                request.log.error(err);
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to update ship configuration.",
                });
            }
        }
    );

    // 2. SHIP MODERNIZATION REQUEST
    fastify.post<PlayerShipModernizationRequest>(
        "/api/player/ship-modernization-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number' },
                        targetPlayerFodderShipIds: {
                            type: 'array',
                            items: { type: 'integer' }
                        }
                    },
                    required: ['targetPlayerShipId', 'targetPlayerFodderShipIds']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { targetPlayerShipId, targetPlayerFodderShipIds, isLuckMode =false, unequipFirst = false } = request.body;
            try {
                const result = await refitService.modernizeShip(userId, targetPlayerShipId, targetPlayerFodderShipIds)
                const safePayload = JSON.parse(
                    JSON.stringify(result, (_, value) =>
                        typeof value === "bigint" ? Number(value) : value
                    )
                );
                return reply.send({
                    success: true,
                    ship: safePayload
                });
            } catch (err: any) {
                request.log.error(err);
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to modernize ship."
                });
            }
        }
    );

    // 3. SHIP LIMIT BREAK REQUEST
    fastify.post<PlayerShipLimitBreakRequest>(
        "/api/player/ship-limit-break-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number' },
                        consumedShipId: { type: 'number' }
                    },
                    required: ['targetPlayerShipId', 'consumedShipId']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { targetPlayerShipId, consumedShipId } = request.body;

            try {
                const result = await refitService.processLimitBreak(userId, targetPlayerShipId, consumedShipId)
                return reply.send({
                    success: true,
                    result: result
                });
            } catch (err: any) {
                request.log.error(err);
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to limit break ship."
                });
            }
        }
    );

    // 4. SHIP HANGAR EXPANSION REQUEST
    fastify.post<PlayerShipHangarExpansionRequest>(
        "/api/player/ship-hangar-expansion-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number' }
                    },
                    required: ['targetPlayerShipId']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { targetPlayerShipId } = request.body;

            try {
                const response = await refitService.processHangarExpansion(userId,targetPlayerShipId)
                // Call hangar expansion service logic here when ready
                return reply.send({
                    success: true,
                    message: response
                });
            } catch (err: any) {
                request.log.error(err);
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to enlarge hangar size."
                });
            }
        }
    );

    // 5. SHIP PLANE REALLOCATION REQUEST
    fastify.post<PlayerShipPlaneReallocationRequest>(
        "/api/player/ship-plane-reallocation-request",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number' },
                        slotAllocations: {
                            type: 'object',
                            additionalProperties: { type: 'integer' }
                        }
                    },
                    required: ['targetPlayerShipId', 'slotAllocations']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { targetPlayerShipId, slotAllocations } = request.body;

            try {
                const response = await refitService.processAircraftReallocation(userId, targetPlayerShipId, slotAllocations)
                // Call plane reallocation service logic here when ready
                return reply.send({
                    success: true,
                    message: response
                });
            } catch (err: any) {
                request.log.error(err);
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to reallocate planes."
                });
            }
        }
    );
}
