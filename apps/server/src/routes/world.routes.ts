import { FastifyInstance } from 'fastify';
import '@fastify/sensible';
import { db } from '../db/client';
import {PlayerProgressionService} from '../utils/player-progression.utils'


export async function worldRoutes(fastify: FastifyInstance) {
    const playerProgressionService = new PlayerProgressionService();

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

                return reply.status(200).send({
                    success: true,
                    //data: currentResources
                });
            }catch (error) {
                fastify.log.error(error);
                return reply.status(500).send({ error: "Failed to sync resources" });
            }
        }
    );
}
