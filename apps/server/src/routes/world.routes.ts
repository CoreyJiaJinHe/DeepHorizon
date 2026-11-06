import { FastifyInstance } from 'fastify';
import '@fastify/sensible';
import { db } from '../db/client';
import {PlayerProgressionService} from '../utils/player-progression.utils'
import {WorldService} from '../services/world.service'


export async function worldRoutes(fastify: FastifyInstance) {
    const playerProgressionService = new PlayerProgressionService();
    const worldService = new WorldService();

    fastify.get(
        "/api/world/get-worlds-and-stages",
        {
            preHandler: [fastify.authenticate],
            schema: {
                tags: ['world'],
                summary: 'Retrieve player world progress',
                description: '',
                response: {
                    200: {
                        description: '',
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'array',
                                items: {
                                    type: 'object',
                                    additionalProperties: true 
                                }
                            }
                        },
                        required: ['success', 'data']
                    },
                    500: {
                        description: 'Server error during world get',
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
                const data = await worldService.getWorlds(userId)

                return reply.status(200).send({
                    success: true,
                    data: data
                });
            }catch (error) {
                fastify.log.error(error);
                return reply.status(500).send({ error: "Failed to get world data" });
            }
        }
    );
}
