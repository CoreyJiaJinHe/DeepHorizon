import { FastifyInstance } from "fastify";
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
    fodderPlayerShipId: number;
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
                tags: ['ship-refit'],
                summary: 'Process equipment refit action',
                description: 'Handles equipment equipping, swapping, unequipped, and stripping actions for a player ship slot.',
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number', description: 'The unique ID of the target player ship' },
                        incomingPlayerEquipmentId: { type: ['number', 'null'], description: 'Equipment ID to equip or swap' },
                        targetSlotIndex: { type: ['number', 'null'], description: 'Target equipment slot index' },
                        isStripShip: { type: 'boolean', description: 'Flag to strip all equipment from ship' }
                    },
                    required: ['targetPlayerShipId']
                },
                response: {
                    200: {
                        description: 'Ship configuration updated successfully',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: { type: 'object', additionalProperties: true }
                        },
                        required: ['success', 'data']
                    },
                    400: {
                        description: 'Invalid equipment ID, locked ship state, or incompatible slot index',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    },
                    500: {
                        description: 'Internal server error processing equipment refit',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    }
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
                tags: ['ship-refit'],
                summary: 'Modernize ship stats',
                description: 'Consumes fodder ship assets to modernize and improve target player ship statistics.',
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number', description: 'Target ship to modernize' },
                        targetPlayerFodderShipIds: {
                            type: 'array',
                            items: { type: 'integer' },
                            description: 'List of fodder ship IDs consumed for stat boosts'
                        }
                    },
                    required: ['targetPlayerShipId', 'targetPlayerFodderShipIds']
                },
                response: {
                    200: {
                        description: 'Ship modernized successfully',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            ship: { type: 'object', additionalProperties: true }
                        },
                        required: ['success', 'ship']
                    },
                    400: {
                        description: 'Invalid fodder selection, missing target ship, or ship at max modernization stats',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    },
                    500: {
                        description: 'Internal server error processing ship modernization',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    }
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
                tags: ['ship-refit'],
                summary: 'Limit break ship',
                description: 'Performs a limit break on a target player ship using a duplicate or required fodder ship.',
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number', description: 'Target ship undergoing limit break' },
                        fodderPlayerShipId: { type: 'number', description: 'Fodder ship consumed for the limit break' }
                    },
                    required: ['targetPlayerShipId', 'fodderPlayerShipId']
                },
                response: {
                    200: {
                        description: 'Ship limit break processed successfully',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            result: { type: 'object', additionalProperties: true }
                        },
                        required: ['success', 'result']
                    },
                    400: {
                        description: 'Invalid fodder ship, level requirement not met, or ship at max limit break tier',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    },
                    500: {
                        description: 'Internal server error processing limit break',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    }
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { targetPlayerShipId, fodderPlayerShipId } = request.body;

            try {
                const result = await refitService.processLimitBreak(userId, targetPlayerShipId, fodderPlayerShipId)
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
                tags: ['ship-refit'],
                summary: 'Expand ship hangar',
                description: 'Expands the hangar capacity or capabilities for a target carrier/aviation ship.',
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number', description: 'Target ship for hangar expansion' }
                    },
                    required: ['targetPlayerShipId']
                },
                response: {
                    200: {
                        description: 'Hangar expanded successfully',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    },
                    400: {
                        description: 'Ship does not support hangar expansion or insufficient resources',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    },
                    500: {
                        description: 'Internal server error processing hangar expansion',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    }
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
                tags: ['ship-refit'],
                summary: 'Reallocate aircraft across slots',
                description: 'Updates aircraft distribution counts across the flight deck slots of an aviation ship.',
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipId: { type: 'number', description: 'Target aircraft carrier ship' },
                        slotAllocations: {
                            type: 'object',
                            additionalProperties: { type: 'integer' },
                            description: 'Map of slot index to assigned aircraft count'
                        }
                    },
                    required: ['targetPlayerShipId', 'slotAllocations']
                },
                response: {
                    200: {
                        description: 'Planes reallocated successfully',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    },
                    400: {
                        description: 'Invalid slot index, aircraft count exceeds slot maximum, or insufficient aircraft pool',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    },
                    500: {
                        description: 'Internal server error processing aircraft reallocation',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' }
                        },
                        required: ['success', 'message']
                    }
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
