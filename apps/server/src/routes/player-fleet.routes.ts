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

export async function playerFleetRoutes(fastify: FastifyInstance) {
    const playerFleetService = new PlayerFleetService()
    /**
     * POST /api/player/get-player-fleets
     * Get all the player fleets
     */
    fastify.get(
        "/api/player/get-player-fleets",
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
                fastify.log.error(error, `Failed to retrieve fleets for user ${userId}`);
                return reply.status(400).send({
                    error: "Fleet Request Denied",
                    message: error.message || "Unable to retrieve player ship fleets context."
                });
            }
        }
    );

}