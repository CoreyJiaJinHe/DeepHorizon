import { FastifyInstance } from 'fastify';
import '@fastify/sensible';
import {ResourceService} from '../services/resource.service'
import { db } from '../db/client';
import {PlayerProgressionService} from '../utils/player-progression.utils'


export async function resourceRoutes(fastify: FastifyInstance) {
    const playerProgressionService = new PlayerProgressionService();

    fastify.post(
        "/api/player/sync-resources",
        { preHandler: [fastify.authenticate] },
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
        { preHandler: [fastify.authenticate] },
        async (request, reply) => {
            try{
                const userId = request.user.id;
                const currentResources = await db.transaction(async (tx) => {
                    return await ResourceService.syncActiveResources(userId, tx);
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
        { preHandler: [fastify.authenticate] },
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
        {preHandler:[fastify.authenticate]},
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
