import { FastifyInstance } from 'fastify';
import '@fastify/sensible';
import {ResourceService} from '../services/resource.service'
import { db } from '../db/client';
import {PlayerProgressionService} from '../utils/player-progression.utils'


export async function resourceRoutes(fastify: FastifyInstance) {
    const playerProgressionService = new PlayerProgressionService();

    fastify.post(
        "/api/player/sync-resources",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-resources'],
                summary: 'Sync active player resources',
                description: 'Heartbeat handler that updates core resources based on elapsed time and returns the updated core and secondary resource values.',
                response: {
                    200: {
                        description: 'Core resources successfully calculated and synced',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'object',
                                additionalProperties: { type: 'number' }
                            }
                        },
                        required: ['success', 'data']
                    },
                    500: {
                        description: 'Server error during resource sync',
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
            try{
                const userId = request.user.id;
                const currentResources = await ResourceService.syncActiveResources(userId)

                return reply.status(200).send({
                    success: true,
                    data: currentResources
                });
            }catch (error) {
                fastify.log.error(error);
                return reply.status(500).send({ error: "Failed to sync resources" });
            }
        }
    );
    
    fastify.post(
        "/api/player/get-resources",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-resources'],
                summary: 'Get player core resources',
                description: 'Retrieves the 5 core resources and 4 secondary resources without performing time-elapsed passive generation syncs.',
                response: {
                    200: {
                        description: 'Player core resources successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'object',
                                additionalProperties: { type: 'number' }
                            }
                        },
                        required: ['success', 'data']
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
            try{
                const userId = request.user.id;
                const currentResources = await db.transaction(async (tx) => {
                    return await ResourceService.getPlayerResources(userId, tx);
                });
                
                return reply.status(200).send({
                    success: true,
                    data: currentResources
                });
            }catch (error) {
                fastify.log.error(error);
                return reply.status(500).send({ error: "Failed to sync resources" });
            }
        }
    );

    fastify.post(
        "/api/player/get-inventory",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-inventory'],
                summary: 'Get player inventory',
                description: 'Retrieves all non-core resources and inventory items owned by the player.',
                response: {
                    200: {
                        description: 'Player inventory successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'object',
                                additionalProperties: { type: 'number' }
                            }
                        },
                        required: ['success', 'data']
                    },
                    500: {
                        description: 'Server error retrieving inventory',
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
            try{
                const userId = request.user.id;
                const result = await ResourceService.getPlayerInventory(userId);

                return reply.status(200).send({
                    success: true,
                    data: result
                });
            }catch (error) {
                fastify.log.error(error);
                return reply.status(500).send({ error: "Failed to get inventory" });
            }
        }
    );


    fastify.post("/api/player/check-rare-earth-progression",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['player-progression'],
                summary: 'Check Rare Earths unlock status',
                description: 'Retrieves the rare-earths progression flag indicating if the player has unlocked Rare Earths feature access.',
                response: {
                    200: {
                        description: 'Progression status successfully retrieved',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            rareEarthsFlag: { type: 'boolean' }
                        },
                        required: ['success', 'rareEarthsFlag']
                    },
                    500: {
                        description: 'Server error checking progression flag',
                        type: 'object',
                        properties: {
                            error: { type: 'string' }
                        },
                        required: ['error']
                    }
                }
            }
        },
        async (request,reply)=>{
            try{
                const userId= request.user.id;
                const rareEarthsFlag= await playerProgressionService.hasUnlockedRareEarths(userId)
                return reply.status(200).send({
                    success: true,
                    rareEarthsFlag: rareEarthsFlag
                });

            } catch (error){
                fastify.log.error(error);
                return reply.status(500).send({error: "Failed to check rare_earths"})
            }
        }
    )
}
