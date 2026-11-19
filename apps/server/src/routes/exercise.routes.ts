import { FastifyInstance } from "fastify";
import { db } from "../db/client";
import { eq } from "drizzle-orm";
import { PlayerFleetService } from "../services/fleet.service";
import { ExercisePVPService as PlayerExerciseService } from '../services/exercise.service';
import { PlayerProgressionService } from '../utils/player-progression.utils';
import { EXERCISE_SETTING_KEYS, ExerciseSettingTypes } from "@deephorizon/shared";
interface PlayerExerciseRequest {

}

interface PlayerStartExercise {
    Body: {
        currentFleetId: number;
        targetSlotIndex: number;
    }
}
interface PlayerChangeExerciseSetting {
    Body: {
        exerciseSetting: string;
    }
}

export async function exerciseRoutes(fastify: FastifyInstance) {
    const playerProgressionService = new PlayerProgressionService()
    const playerExerciseService = new PlayerExerciseService(playerProgressionService)

    /**
     * GET /api/player/get-exercise-fleets
     * Get all the exercise fleets
     */
    fastify.get(
        "/api/exercise/get-exercise-fleet",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['exercise-fleets'],
                summary: 'Get exercise fleets resources',
                description: 'Retrieves the 5 time-limited exercise fleets',
                response: {
                    200: {
                        description: 'Exercise Fleets successfully retrieved',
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
                const exerciseFleets = await playerExerciseService.getBoard(userId)
                console.log("Exercise Fleets returning", exerciseFleets)
                return reply.status(200).send({
                    success: true,
                    message: "Exercise Fleets retrieved.",
                    data: exerciseFleets
                });
            } catch (error: any) {
                request.log.error(error, `Failed to retrieve Exercise Fleets for user ${userId}`);
                return reply.status(500).send({
                    error: "Exercise Fleets Request Denied",
                    message: error.message || "Unable to retrieve Exercise Fleets context."
                });
            }
        }
    );


    /**
     * POST /api/player/start-exercise
     * Start an exercise combat against target slotIndex.
     */
    fastify.post<PlayerStartExercise>(
        "/api/exercise/start-exercise",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['exercise-fleets'],
                summary: 'Initiate exercise combat',
                description: 'Initiate exercise combat against the targeted fleet',
                response: {
                    200: {
                        description: 'Exercise successfully completed and results retrieved',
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
                        description: 'Server error performing the exercise against the fleet',
                        type: 'object',
                        properties: {
                            error: { type: 'string' }
                        },
                        required: ['error']
                    }
                },
                body: {
                    type: "object",
                    required: ["currentFleetId", "slotIndex"],
                    properties: {
                        targetFleetId: { type: "integer" },
                        slotIndex: {
                            type: "integer",
                            minimum: 0,
                            maximum: 5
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

                // Handle known business rule errors (e.g., Flagship lock in Fleet 1)
                const statusCode = err.statusCode || 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err.message || "Failed to perform exercise against target fleet.",
                });

            }

        }
    )

    fastify.post<PlayerChangeExerciseSetting>(
        "/api/exercise/exercise-setting-modification",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ["exercise-fleets"],
                summary: "Change preferred exercise setting",
                description: "Change preferred exercise setting to determine the type and quality of exercise fleets",
                body: {
                    type: "object",
                    required: ["exerciseSetting"],
                    additionalProperties: false,
                    properties: {
                        exerciseSetting: {
                            type: "string",
                            enum: [...EXERCISE_SETTING_KEYS],
                        },
                    },
                },
                response: {
                    200: {
                        description: "Exercise setting successfully changed",
                        type: "object",
                        required: ["success"],
                        properties: {
                            success: { type: "boolean" },
                            data: { type: ["object", "null"], additionalProperties: true },
                        },
                    },
                    400: {
                        description: "Invalid request or business rule violation",
                        type: "object",
                        required: ["success", "message"],
                        properties: {
                            success: { type: "boolean" },
                            message: { type: "string" },
                        },
                    },
                    500: {
                        description: "Server error changing the exercise setting for the player",
                        type: "object",
                        required: ["success", "message"],
                        properties: {
                            success: { type: "boolean" },
                            message: { type: "string" },
                        },
                    },
                },
            },
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const { exerciseSetting } = request.body;

                if (
                    typeof exerciseSetting !== "string" ||
                    !(EXERCISE_SETTING_KEYS as readonly string[]).includes(exerciseSetting)
                ) {
                    return reply.status(400).send({
                        success: false,
                        message: `Invalid exerciseSetting: "${String(exerciseSetting)}".`,
                    });
                }

                const validatedSetting = exerciseSetting as ExerciseSettingTypes;
                const result = await playerExerciseService.updateExerciseSetting(userId, validatedSetting);

                return reply.status(200).send({
                    success: true,
                    data: result ?? null,
                });
            } catch (err: any) {
                request.log.error(err);

                const statusCode = typeof err?.statusCode === "number" ? err.statusCode : 400;
                return reply.status(statusCode).send({
                    success: false,
                    message: err?.message || "Failed to update exercise setting.",
                });
            }
        }
    );
    fastify.get(
        "/api/exercise/get-exercise-setting",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ["exercise-fleets"],
                summary: "Get preferred exercise setting",
                description: "Retrieves the player's preferred exercise setting for determining exercise fleet types and quality",
                response: {
                    200: {
                        description: "Exercise setting successfully retrieved",
                        type: "object",
                        required: ["success"],
                        properties: {
                            success: { type: "boolean" },
                            data: {
                                type: ["object", "null"],
                                additionalProperties: true,
                                properties: {
                                    userId: { type: "number" },
                                    exerciseSetting: { type: ["string", "null"] },
                                    nextResetAt: { type: "string" },
                                },
                            },
                        },
                    },
                    400: {
                        description: "Invalid request or business rule violation",
                        type: "object",
                        required: ["success", "message"],
                        properties: {
                            success: { type: "boolean" },
                            message: { type: "string" },
                        },
                    },
                    500: {
                        description: "Server error retrieving the exercise setting for the player",
                        type: "object",
                        required: ["success", "message"],
                        properties: {
                            success: { type: "boolean" },
                            message: { type: "string" },
                        },
                    },
                },
            },
        },
        async (request, reply) => {
            const userId = request.user.id;
            try {
                const setting = await playerExerciseService.retrieveExerciseSetting(userId);

                return reply.status(200).send({
                    success: true,
                    data: setting ?? null,
                });
            } catch (err: any) {
                request.log.error(err);

                const statusCode = typeof err?.statusCode === "number" ? err.statusCode : 500;
                return reply.status(statusCode).send({
                    success: false,
                    message: err?.message || "Failed to retrieve exercise setting.",
                });
            }
        }
    );
}