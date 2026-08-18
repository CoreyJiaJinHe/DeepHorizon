import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { PlayerFleetService } from "../services/fleet.service";
import { PlayerRosterService } from '../services/player-roster.service';

interface PlayerFleetNameRenameRequest {
    Params: {
        playerFleetId: number;
    };
    Body: {
        newName: string;
    };
}
interface PlayerFleetMemberRemovalRequest {
    Body: {
        targetFleetId: number;
        slotIndices: number[];
    }
}

export interface FleetModificationPayload {
    targetFleetId: number | null;       // Fleet receiving the moving ship
    targetFleetNumber: number;
    movingShipId: number;        // Ship being moved
    toSlotIndex: number;         // Slot index in target fleet (0-5)
}
export interface PlayerFleetMemberModificationRequest {
    Body: FleetModificationPayload
}

export async function playerFleetRoutes(fastify: FastifyInstance) {
    const playerRosterService = new PlayerRosterService()
    const playerFleetService = new PlayerFleetService(playerRosterService)
    /**
     * GET /api/player/get-player-fleets
     * Get all the player fleets
     */
    fastify.get(
        "/api/player/get-player-fleet-slots",
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const playerFleetSlots = await playerFleetService.getPlayerAvailableFleetSlots(userId)
                console.log(playerFleetSlots)
                return reply.status(200).send({
                    success: true,
                    message: "Fleets slots retrieved.",
                    data: playerFleetSlots
                });
            } catch (error: any) {
                request.log.error(error, `Failed to retrieve fleets for user ${userId}`);
                return reply.status(400).send({
                    error: "Fleet Request Denied",
                    message: error.message || "Unable to retrieve player ship fleets context."
                });
            }
        }
    );
    fastify.get(
        "/api/player/get-player-allowed-fleets",
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const playerFleets = await playerFleetService.retrieveFleetOrganizerData(userId)
                const safePayload = JSON.parse(
                    JSON.stringify(playerFleets, (_, value) =>
                        typeof value === "bigint" ? Number(value) : value
                    )
                );
                console.log(safePayload)
                return reply.status(200).send({
                    success: true,
                    message: "Fleets retrieved.",
                    data: safePayload
                });
            } catch (error: any) {
                request.log.error(error, `Failed to retrieve fleets for user ${userId}`);
                return reply.status(400).send({
                    error: "Fleet Request Denied",
                    message: error.message || "Unable to retrieve player ship fleets context."
                });
            }
        }
    );
    fastify.post<PlayerFleetMemberRemovalRequest>(
        "/api/player/fleet-modification-removal",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: "object",
                    required: ["targetFleetId", "slotIndices"],
                    properties: {
                        targetFleetId: { type: "integer" },
                        slotIndices: {
                            type: "array",
                            items: {
                                type: "integer",
                                minimum: 0,
                                maximum: 5
                            }
                        },
                    },
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const result = await playerFleetService.unassignFleetMembers(userId, request.body.targetFleetId, request.body.slotIndices);

                return reply.send({
                    success: true,
                    data: result,
                });
            } catch (err: any) {
                request.log.error(err);

                // Handle known business rule errors (e.g., Flagship lock in Fleet 1)
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to update fleet configuration.",
                });

            }
            
        }
    )
    fastify.post<PlayerFleetMemberModificationRequest>(
        "/api/player/fleet-modification",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: "object",
                    required: ["movingShipId", "toSlotIndex"],
                    properties: {
                        targetFleetId: { type: "integer", nullable: true },
                        targetFleetNumber: { type: "integer", minimum: 1, maximum: 10 },
                        movingShipId: { type: "integer" },
                        toSlotIndex: { type: "integer", minimum: 0, maximum: 5 },
                    },
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const result = await playerFleetService.modifyFleetMember(userId, request.body);

                return reply.send({
                    success: true,
                    data: result,
                });
            } catch (err: any) {
                request.log.error(err);

                // Handle known business rule errors (e.g., Flagship lock in Fleet 1)
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to update fleet configuration.",
                });

            }
        }
    )


    fastify.post<PlayerFleetNameRenameRequest>(
        "/api/player/rename-fleet/:playerFleetId",
        {
            preHandler: [fastify.authenticate],
            schema: {
                params: {
                    type: 'object',
                    properties: {
                        playerFleetId: { type: 'integer' }
                    },
                    required: ['playerFleetId']
                },
                body: {
                    type: 'object',
                    properties: {
                        newName: { type: 'string' }
                    },
                    required: ['newName']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { playerFleetId } = request.params; // Fully typed as a number
            const { newName } = request.body;         // Fully typed as a string
            console.log(playerFleetId)
            try {
                const success = await playerFleetService.renameFleet(userId, playerFleetId, newName)
                if (success) {
                    return reply.send({ success: success, message: `Successfully renamed fleet to ${newName}` });
                }
                return reply.send({ success: false, message: `Failed to rename fleet to ${newName}` })

            } catch (error: any) {
                request.log.error(error, `Failed to rename fleet ${playerFleetId} for user ${userId}`);
                return reply.code(500).send({ error: "Internal Server Error" });
            }
        }
    )

}