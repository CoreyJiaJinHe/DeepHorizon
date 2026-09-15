import { FastifyInstance } from 'fastify';
import '@fastify/sensible';
import { PlayerService } from "../services/player.service";

export async function playerRoutes(fastify: FastifyInstance) {

    // POST /player/play
    // Triggered when hitting "Play" or "New Game" from the main menu/dashboard
    fastify.post(
        "/api/player/play",
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            const userId = request.user.id;

            try {
                const gameSession = await PlayerService.enterGame(userId);

                return reply.status(200).send({
                    success: true,
                    message: gameSession.isNewPlayer
                        ? "New game profile established successfully!"
                        : "Welcome back. Game session synchronized.",
                    data: [gameSession.playerData, ] //gameSession.resourceData
                });
            } catch (error: any) {
                fastify.log.error(error, `Failed to launch game engine session for user ${userId}`);
                return reply.status(500).send({
                    error: "Internal Server Error",
                    message: error.message || "Unable to launch gameplay loop.",
                });
            }
        }
    );
    fastify.post(
        "/api/player/exit",
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            const userId = request.user.id;

            try {
                await PlayerService.exitGame(userId);
                return reply.status(200).send({ success: true, message: "Gameplay session saved cleanly." });
            } catch (error: any) {
                fastify.log.error(error, `Failed to cleanly exit game state for user ${userId}`);
                return reply.status(500).send({ error: "Internal Server Error" });
            }
        }
    );
}
