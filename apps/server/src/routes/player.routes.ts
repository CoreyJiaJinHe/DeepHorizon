import { FastifyInstance } from 'fastify';
import '@fastify/sensible';
import { PlayerService } from "../services/player.service";
interface InitializeAccountRequest {
    Body:{targetShipTemplateCode: string;}
}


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
                console.log("gameSession", gameSession)
                if (gameSession.isNewPlayer){
                    return reply.status(200).send({
                    success: true,
                    message: "New Player Initialization starting.",
                    data: {
                        isNewPlayer: true,
                        starterShipOptions: gameSession.starterShipOptions,
                    }
                });
                }

                return reply.status(200).send({
                    success: true,
                    message: "Welcome back. Game session synchronized.",
                    data: {
                        isNewPlayer: false,
                        playerData: gameSession.playerData,
                    }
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

    fastify.post<InitializeAccountRequest>(
        "/api/player/initialize",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    type: 'object',
                    properties: {
                        targetPlayerShipCode: { type: 'string' },
                    },
                    required: ['targetShipTemplateCode']
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const { targetShipTemplateCode} = request.body;

                const gameSession = await PlayerService.seedNewPlayer(userId, targetShipTemplateCode);
                return reply.status(200).send({
                    success: true,
                    message: "New Player initialized. Game session starting.",
                    data: [gameSession.playerData] //gameSession.resourceData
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
