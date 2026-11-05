import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { PlayerRosterService } from "../services/player-roster.service";

interface GetPlayerEquipmentRoster{
    Querystring:{
        getEquipped: boolean;
    }
}

interface GetActiveEquipmentPathRequest {
    Params: {
        playerShipId: number;
    };
}

interface PatchLockEquipmentRequest{
    Body:{
        targetEquipmentId: number;
    }
}

interface GetActiveEquipmentQueryRequest {
    Querystring: {
        playerShipId: number;
    };
}

export async function playerRosterRoutes(fastify: FastifyInstance) {
    const RosterService = new PlayerRosterService()
    /**
     * POST /api/player/get-ship-roster-light
     * Get all the player owned ships with light details
     */
    fastify.get(
        "/api/player/get-ship-roster-light",
        { preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-roster'],
                summary: 'Get player ship roster light',
                description: 'Retrieves all player-owned ships with light details.',
                response: {
                    200: {
                        description: 'Ship roster successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                            data: { type: 'array', items: { type: 'object', additionalProperties: true } }
                        },
                        required: ['success', 'message', 'data']
                    },
                    400: {
                        description: 'Roster request denied',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    },
                    500: {
                        description: 'Internal server error retrieving ship roster',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    }
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const playerShipRoster = await RosterService.getPlayerDetailedShipRoster(userId)
                const safePayload = JSON.parse(
                    JSON.stringify(playerShipRoster, (_, value) =>
                        typeof value === "bigint" ? Number(value) : value
                    )
                );
                return reply.status(200).send({
                    success: true,
                    message: "Full roster retrieved.",
                    data: safePayload
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to retrieve roster for user ${userId}`);
                return reply.status(400).send({
                    error: "Roster Request Denied",
                    message: error.message || "Unable to retrieve player ship roster context."
                });
            }
        }
    );
    fastify.get(
        "/api/player/get-ship-roster-detailed",
        { preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-roster'],
                summary: 'Get player ship roster detailed',
                description: 'Retrieves all player-owned ships with detailed attribute listings.',
                response: {
                    200: {
                        description: 'Detailed ship roster successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                            data: { type: 'array', items: { type: 'object', additionalProperties: true } }
                        },
                        required: ['success', 'message', 'data']
                    },
                    400: {
                        description: 'Roster request denied',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    },
                    500: {
                        description: 'Internal server error retrieving detailed ship roster',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    }
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const playerShipRoster = await RosterService.getPlayerDetailedShipRoster(userId)
                const safePayload = JSON.parse(
                    JSON.stringify(playerShipRoster, (_, value) =>
                        typeof value === "bigint" ? Number(value) : value
                    )
                );
                return reply.status(200).send({
                    success: true,
                    message: "Full roster retrieved.",
                    data: safePayload
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to retrieve roster for user ${userId}`);
                return reply.status(400).send({
                    error: "Roster Request Denied",
                    message: error.message || "Unable to retrieve player ship roster context."
                });
            }
        }
    );
    
    fastify.post(
        "/api/player/disassemble-ships",
        {preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-roster'],
                summary: 'Disassemble player ships',
                description: 'Scraps specified player ships from the roster, returning resources and optionally stripping equipment.',
                body: {
                    type: 'object',
                    properties: {
                        playerShipIds: {
                            type: 'array',
                            items: { type: 'integer' },
                            description: 'Array of unique player ship IDs to disassemble'
                        },
                        stripEquipment: {
                            type: 'boolean',
                            description: 'Flag to automatically unequip and retain all attached equipment before scrapping'
                        }
                    },
                    required: ['playerShipIds']
                },
                response: {
                    200: {
                        description: 'Ships disassembled successfully',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                            data: { type: 'object', additionalProperties: true }
                        },
                        required: ['success', 'message', 'data']
                    },
                    400: {
                        description: 'Invalid ship IDs payload or roster modification denied',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    },
                    500: {
                        description: 'Internal server error during ship disassembly',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    }
                }
            }
        },
        async (request,reply) =>{
            const userId= request.user.id
            const { playerShipIds, stripEquipment } = request.body as {
                playerShipIds?: number[];
                stripEquipment?: boolean;
            };
            // Input Validation
            if (!Array.isArray(playerShipIds) || playerShipIds.length === 0) {
                return reply.status(400).send({
                    success: false,
                    error: "Invalid payload",
                    message: "playerShipIds must be a non-empty array."
                });
            }

            try{
                const response = await RosterService.deleteShipFromPlayerRoster(
                    userId,
                    playerShipIds,
                    Boolean(stripEquipment)
                );
                

                return reply.status(200).send({
                    success: true,
                    message: "Ships diassembled.",
                    data: response
                })
            }
            catch(error:any){
                fastify.log.error(error, `Failed to delete ships from roster for user ${userId}`);
                return reply.status(400).send({
                    error: "Roster modification denied",
                    message: error.message || "Unable to delete player ship from roster context."
                })
            }
        }
    )

    fastify.get<GetPlayerEquipmentRoster>(
        "/api/player/get-equipment-roster",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-roster'],
                summary: 'Get player equipment roster',
                description: 'Retrieves all equipment pieces owned by the player, with filtering options for equipped items.',
                querystring: {
                    type: 'object',
                    properties: {
                        getEquipped: { type: 'boolean', default: true, description: 'Include equipped items in response' }
                    }
                },
                response: {
                    200: {
                        description: 'Equipment roster successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                            data: { type: 'array', items: { type: 'object', additionalProperties: true } }
                        },
                        required: ['success', 'message', 'data']
                    },
                    400: {
                        description: 'Equipment roster request denied',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    },
                    500: {
                        description: 'Internal server error retrieving equipment roster',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    }
                }
            }
        },
        async (request,reply)=>{
            const userId= request.user.id
            try{
                const { getEquipped = false } = (request.query as { getEquipped?: boolean }) || {};
                const playerEquipmentRoster = await RosterService.getPlayerEquipmentRoster(userId, getEquipped)

                // console.log("PlayerEquipmentRoster", playerEquipmentRoster, { depth: null })
                //True for the disassembly equipment panel overlay.
                //It essentially means, don't show if it is currently equipped.
                const safePayload = JSON.parse(
                    JSON.stringify(playerEquipmentRoster, (_, value) =>
                        typeof value === "bigint" ? Number(value) : value
                    )
                );

                return reply.status(200).send({
                    success: true,
                    message: "All equipment retrieved.",
                    data: safePayload
                });
            }
            catch (error:any){
                fastify.log.error(error, `Failed to get equipment roster for user ${userId}`);
                return reply.status(400).send({
                    error: "Roster Request Denied",
                    message: error.message || "Unable to retrieve player equipment roster context."
                })
            }
        }
    )

    fastify.post<PatchLockEquipmentRequest>(
        "/api/player/lock-equipment-request/",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-roster'],
                summary: 'Lock or unlock player equipment',
                description: 'Toggles the lock status of a specific player equipment item to prevent accidental scrapping or usage.',
                body: {
                    type: 'object',
                    properties: {
                        targetEquipmentId: { type: 'integer', minimum: 1, description: 'Unique ID of the equipment item to lock/unlock' }
                    },
                    required: ['targetEquipmentId']
                },
                response: {
                    200: {
                        description: 'Equipment lock state updated successfully',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            equipmentId: { type: 'integer' }
                        },
                        required: ['success', 'equipmentId']
                    },
                    400: {
                        description: 'Invalid equipment ID or lock request denied',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    },
                    500: {
                        description: 'Internal server error updating equipment lock state',
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                            message: { type: 'string' }
                        },
                        required: ['error', 'message']
                    }
                }
            }
        },
        async (request,reply)=>{
            const userId= request.user.id
            const equipmentId = request.body.targetEquipmentId
            try{
                //const playerEquipmentRoster = await RosterService.getPlayerEquipmentRoster(userId)

                return reply.status(200).send({
                    success: true,
                    equipmentId
                });
            }
            catch (error:any){
                fastify.log.error(error, `Failed to lock equipment ${equipmentId} for user ${userId}`);
                return reply.status(400).send({
                    error: "Roster Request Denied",
                    message: error.message || "Failed to lock player equipment roster context."
                })
            }
        }
    )




    /**
 * OPTION A: Query Parameter Implementation
 * 
 * URL Format: GET /api/player/get-ship-active-equipment?playerShipId=5
 * 
 * Pros: 
 *  - Matches standard search/filter API design patterns.
 *  - Highly flexible if you want to allow optional filters or multiple parameters later.
 * Cons:
 *  - Path is technically less "RESTful" if you view the ship as a direct resource.
 */
    fastify.get<GetActiveEquipmentQueryRequest>(
        "/api/player/get-ship-active-equipment",
        {
            preHandler: [fastify.authenticate],
            schema: {
                querystring: { // <-- Validates the ?playerShipId=X query string
                    type: 'object',
                    properties: {
                        playerShipId: { type: 'integer', minimum: 1 }
                    },
                    required: ['playerShipId']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            // Fastify parses the query string and TypeScript knows this is a number
            const playerShipId = request.query.playerShipId;

            // DB logic to retrieve equipment using (userId, playerShipId) goes here
        }
    );
    /**
     * OPTION B: Path Parameter Implementation
     * 
     * URL Format: GET /api/player/get-ship-active-equipment/5
     * 
     * Pros:
     *  - Clean, idiomatic REST API structure (identifies a specific resource by path).
     *  - Makes it clear that the resource '5' is a primary target of the request.
     * Cons:
     *  - Harder to make optional; the URL path structure strictly demands the parameter to route correctly.
     */
    fastify.get<GetActiveEquipmentPathRequest>(
        "/api/player/get-ship-active-equipment/:playerShipId", // <-- :playerShipId is a variable path segment
        {
            preHandler: [fastify.authenticate],
            schema: {
                params: { // <-- Validates the path variable
                    type: 'object',
                    properties: {
                        playerShipId: { type: 'integer', minimum: 1 }
                    },
                    required: ['playerShipId']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            // Fastify extracts the variable from the path and TypeScript types it as a number
            const playerShipId = request.params.playerShipId;

            // DB logic to retrieve equipment using (userId, playerShipId) goes here
        }
    );
}