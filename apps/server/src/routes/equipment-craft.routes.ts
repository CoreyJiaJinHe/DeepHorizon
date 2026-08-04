import { FastifyInstance } from 'fastify';
import '@fastify/sensible';
import { EquipmentCraftService } from '../services/equipment-craft.service'
import { PlayerDiscoveryService } from '../utils/player-discovery.utils';
import { PlayerProgressionService } from '../utils/player-progression.utils';
import { db } from '../db/client';
import { ResourceService } from '../services/resource.service';


interface CraftRandomEquipmentRequest {
    Body: {
        fuel: number;
        ammo: number;
        steel: number;
        bauxite: number;
        rare_earths?: number;
        count?: number;
    }
}
interface CraftSpecificEquipmentRequest {
    Body: {
        equipmentTemplateCode: string;
        count?: number;
    }
}

export async function equipmentCraftRoutes(fastify: FastifyInstance) {
    const playerProgressionService = new PlayerProgressionService();
    const playerDiscoveryService = new PlayerDiscoveryService();
    const playerResourceService = new ResourceService();

    const equipmentCraftService = new EquipmentCraftService(playerProgressionService, playerDiscoveryService, playerResourceService);

    fastify.post<CraftRandomEquipmentRequest>(
        "/api/player/craft-random-equipment",
        {
            preHandler: [fastify.authenticate],
            schemaErrorFormatter: (errors) => new Error("You must provide at least 10 of each required resource."),
            schema: {
                body: {
                    type: 'object',
                    required: ['fuel', 'ammo', 'steel', 'bauxite'],
                    properties: {
                        fuel: { type: 'integer', minimum: 10 },
                        ammo: { type: 'integer', minimum: 10 },
                        steel: { type: 'integer', minimum: 10 },
                        bauxite: { type: 'integer', minimum: 10 },
                        rare_earths: { type: 'integer' }, // Base type check
                        count: { type: 'integer', minimum: 1, maximum: 10, default: 1 }
                    },
                    // If rare_earths key exists in payload, enforce minimum: 10
                    allOf: [
                        {
                            if: { required: ['rare_earths'] },
                            then: {
                                properties: {
                                    rare_earths: { type: 'integer', minimum: 10 }
                                }
                            }
                        }
                    ]
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { fuel, ammo, steel, bauxite, rare_earths = 0, count = 1 } = request.body;
            try {
                const result = await db.transaction(async (tx) => {
                    return await equipmentCraftService.executeRandomCraft(
                        tx,
                        { fuel, ammo, steel, bauxite, rare_earths },
                        userId,
                        false,
                        count
                    );
                });

                return reply.status(200).send({
                    success: true,
                    data: result
                });
            }
            catch (error: any) {
                request.log.error(error);
                return reply.status(400).send({
                    success: false,
                    message: error.message || "Failed to execute crafting operation."
                });
            }


        }
    )
    fastify.post<CraftSpecificEquipmentRequest>(
        "/api/player/craft-specific-equipment",
        {
            preHandler: [fastify.authenticate],
            schema: {
                body: {
                    required: ['equipmentTemplateCode'],
                    properties: {
                        equipmentTemplateCode: { type: 'string' },
                        count: { type: 'integer', minimum: 1, maximum: 10, default: 1 }
                    }
                }
            }
        },
        async (request, reply) => {
            const userId = request.user.id;
            const { equipmentTemplateCode, count } = request.body
            try {
                const result = await db.transaction(async (tx) => {
                    return await equipmentCraftService.craftSpecificEquipment(
                        equipmentTemplateCode,
                        userId,
                        tx,
                        count
                    );
                });

                return reply.status(200).send({
                    success: true,
                    data: result
                });
            } catch (error: any) {
                request.log.error(error);
                return reply.status(400).send({
                    success: false,
                    message: error.message || "Failed to craft equipment."
                });
            }
        });

    fastify.get("/api/player/discovered-crafting-recipes", {
        preHandler: [fastify.authenticate],
    },
        async (request, reply) => {
            const userId = request.user.id;
            console.log(`Attempting to get recipes for:${userId}`)
            try {
                const recipes = await equipmentCraftService.getPlayerRecipeBook(userId);
                console.log(recipes)
                return reply.status(200).send({
                    success: true,
                    data: recipes
                });
            } catch (error: any) {
                request.log.error(error);
                return reply.status(400).send({
                    success: false,
                    message: error.message || "Failed to fetch discovered recipes."
                });
            }
        });
}

