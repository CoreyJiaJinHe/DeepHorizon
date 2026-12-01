import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { PlayerFleetService } from "../services/fleet.service";
import { PlayerProgressionService } from '../utils/player-progression.utils';


interface PlayerStartExpedition {
    Body: {
        currentFleetId: number;
        targetExpeditionId: number;
    }
}
interface PlayerGetExpeditionResults {
    Body: {
        currentFleetId: number;
    }
}


export async function expeditionRoutes(fastify: FastifyInstance) {
    const playerProgressionService = new PlayerProgressionService()
    // const playerExerciseService = new PlayerExerciseService(playerProgressionService)

    /**
     * GET /api/expedition/get-expeditions
     * Get all the expeditions
     */
    fastify.get(
        "/api/expedition/get-expeditions",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['expeditions'],
                summary: 'Get expeditions resources',
                description: 'Retrieves the expeditions',
                response: {
                    200: {
                        description: 'Expeditions successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                            data: {
                                type: 'object',
                                additionalProperties: true,
                            },
                        },
                        required: ['success', 'data'],
                    },
                    500: {
                        description: 'Server error retrieving resources',
                        type: 'object',
                        properties: {
                            error: { type: 'string' }
                        },
                        required: ['error']
                    }
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                //const exerciseFleets = await playerExerciseService.getBoard(userId)
                //console.log("Exercise Fleets returning", exerciseFleets)
                return reply.status(200).send({
                    success: true,
                    message: "Expeditions retrieved.",
                    //data: exerciseFleets
                });
            } catch (error: any) {
                request.log.error(error, `Failed to retrieve Expeditions for user ${userId}`);
                return reply.status(500).send({
                    error: "Expeditions Request Denied",
                    message: error.message || "Unable to retrieve Expeditions context."
                });
            }
        }
    );


    /**
     * POST /api/expedition/start-expedition
     * Start an expedition with fleet on expedition id.
     */
    fastify.post<PlayerStartExpedition>(
        "/api/expedition/start-expedition",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['expeditions'],
                summary: 'Initiate expedition',
                description: 'Initiate expedition on targeted expedition with fleet',
                response: {
                    200: {
                        description: 'Expedition successfully started',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'object',
                            }
                        },
                        required: ['success', 'data']
                    },
                    500: {
                        description: 'Server error starting the expedition fleet against chosen expedition',
                        type: 'object',
                        properties: {
                            error: { type: 'string' }
                        },
                        required: ['error']
                    }
                },
                body: {
                    type: "object",
                    required: ["currentFleetId", "targetExpeditionId"],
                    properties: {
                        targetFleetId: { type: "integer" },
                        targetExpeditionId: {
                            type: "integer",
                        }
                    },
                },
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                //const combatLog = await playerExerciseService.startExercise(userId, request.body.currentFleetId, request.body.slotIndex);

                return reply.send({
                    success: true,
                    //data: combatLog,
                });
            } catch (err: any) {
                request.log.error(err);

                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to start expedition with target fleet.",
                });

            }

        }
    )

    /**
     * GET /api/expedition/get-expedition-results
     * Get the results of an existing, elapsed expedition on fleetId
     */
    fastify.post<PlayerGetExpeditionResults>(
        "/api/expedition/get-expedition-results",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['expeditions'],
                summary: 'Get expedition results',
                description: 'Get expedition on targeted expedition fleet',
                response: {
                    200: {
                        description: 'Expedition results successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'object',
                            }
                        },
                        required: ['success', 'data']
                    },
                    500: {
                        description: 'Server error retrieving the expedition fleet results',
                        type: 'object',
                        properties: {
                            error: { type: 'string' }
                        },
                        required: ['error']
                    }
                },
                body: {
                    type: "object",
                    required: ["currentFleetId"],
                    properties: {
                        targetFleetId: { type: "integer" },
                    },
                },
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                //const combatLog = await playerExerciseService.startExercise(userId, request.body.currentFleetId, request.body.slotIndex);

                return reply.send({
                    success: true,
                    //data: combatLog,
                });
            } catch (err: any) {
                request.log.error(err);

                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to retrieve expedition results for target fleet.",
                });

            }

        }
    )
}