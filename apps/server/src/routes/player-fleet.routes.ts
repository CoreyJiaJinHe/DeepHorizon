import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { PlayerFleetService } from "../services/fleet.service";

interface GetActiveEquipmentPathRequest {
    Params: {
        playerShipId: number;
    };
}
interface GetActiveEquipmentQueryRequest {
    Querystring: {
        playerShipId: number;
    };
}

interface PlayerFleetNameRenameRequest {
    Params: {
        playerFleetId: number;
    };
    Body: {
        newName: string;
    };
}

export async function playerFleetRoutes(fastify: FastifyInstance) {
    const playerFleetService = new PlayerFleetService()
    /**
     * POST /api/player/get-player-fleets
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
                const success = await playerFleetService.renameFleet(userId,playerFleetId,newName)
                if (success){
                    return reply.send({ success: success, message: `Successfully renamed fleet to ${newName}` });
                }
                return reply.send({success:false, message: `Failed to rename fleet to ${newName}`})

            } catch (error: any) {
                request.log.error(error, `Failed to rename fleet ${playerFleetId} for user ${userId}`);
                return reply.code(500).send({ error: "Internal Server Error" });
            }
        }
    )

}