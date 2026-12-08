import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import '@fastify/sensible';
import { getMetaData, appendShipJsonSeed, grabShipJsonSeed, appendEquipmentJsonSeed, grabEquipmentJsonSeed, grabEnemyJsonSeed, appendEnemyJsonSeed, appendWorldJsonSeed, grabWorldJsonSeed, grabExpeditionsJsonSeed } from '../services/developer.service'

interface DevSeedQuery {
  type?: string;
}

const seedQuerySchema = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      default: 'any',
      description: 'Category/type filter (e.g., destroyer, cargo, main_gun, or "any")'
    }
  }
};

const worldSeedQuerySchema = {
  type: 'object',
  properties: {
    ids: {
      anyOf: [
        { type: 'string' },
        { type: 'array', items: { type: 'string' } }
      ],
      default: 'any',
      description: 'World ID(s) filter (e.g. "any", "1", "1,2", or ?ids=1&ids=2)'
    }
  }
};

interface WorldSeedQuery {
  ids?: string | string[];
}

const standardErrorResponses = {
  400: {
    description: 'Invalid category filter or input payload',
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      error: { type: 'string' }
    }
  },
  500: {
    description: 'Server/Filesystem error during processing',
    type: 'object',
    properties: {
      error: { type: 'string' },
      details: { type: 'string' }
    },
    required: ['error']
  }
};


export async function devRoutes(fastify: FastifyInstance) {

  // GET /dev/api/dev-metadata
  fastify.get(
    '/dev/api/dev-metadata',
    {
      schema: {
        tags: ['dev'],
        summary: 'Get development metadata',
        description: 'Retrieves metadata about the database key-values.',
        response: {
          200: {
            description: 'Metadata successfully retrieved',
            type: 'object',
            additionalProperties: true,
          },
          500: standardErrorResponses[500]
        }
      }
    },
    async (request, reply) => {
      try {
        const metadata = await getMetaData();
        return reply.status(200).send(metadata);
      } catch (error: any) {
        fastify.log.error(error);
        return reply.status(500).send({
          error: 'Database schema generation routine failed.',
          details: error.message
        });
      }
    }
  );

  fastify.get<{ Querystring: DevSeedQuery }>(
    '/dev/api/get-ships',
    {
      schema: {
        tags: ['dev'],
        summary: 'Get ship data',
        description: 'Retrieves record data from the ship database by category.',
        querystring: seedQuerySchema,
        response: {
          200: {
            description: 'Ship data successfully retrieved',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        const { type = 'any' } = request.query;
        fastify.log.info(`[Get Ships Route] Requesting category: "${type}"`);

        const result = await grabShipJsonSeed(type);

        if (!result.success) {
          // 400 Bad Request if they passed an invalid ship type or the file is missing
          const isValidationError = result.error?.includes('[Validation Failure]');
          const statusCode = isValidationError ? 400 : 500;
          return reply.status(statusCode).send(result);
        }

        if (!result.success) {
          return reply.status(400).send(result);
        }

        // 200 OK for successful data retrieval (201 is typically reserved for "Created")
        return reply.status(200).send(result);

      } catch (error: any) {
        // 500 Internal Server Error for actual system/filesystem failures
        return reply.status(500).send({
          error: 'Failed to read unified configuration entity record from seed matrix data paths.',
          details: error.message
        });
      }
    }
  );


  // POST /dev/api/write-ships
  fastify.post(
    '/dev/api/write-ships',
    {
      schema: {
        tags: ['dev'],
        summary: 'Append ship seed data',
        description: 'Appends new ship records directly to the target seed matrix files.',
        response: {
          201: {
            description: 'Ship seed data created/updated successfully',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        fastify.log.info(`[Post Write Ships Route] Saving data`);
        // Pass the form body payload straight into the JSON writing engine
        const result = await appendShipJsonSeed(request.body);
        return reply.status(201).send(result);
      } catch (error: any) {
        fastify.log.error(error);
        return reply.status(500).send({
          error: 'Failed to write unified configuration entity record onto seed matrix data paths.',
          details: error.message
        });
      }
    });

  // GET /dev/api/get-equipment
  fastify.get<{ Querystring: DevSeedQuery }>(
    '/dev/api/get-equipment',
    {
      schema: {
        tags: ['dev'],
        summary: 'Get equipment data',
        description: 'Retrieves equipment entity data by equipment category.',
        querystring: seedQuerySchema,
        response: {
          200: {
            description: 'Equipment data successfully retrieved',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        const { type = 'any' } = request.query;
        fastify.log.info(`[Get Equipment Route] Requesting category: "${type}"`);

        const result = await grabEquipmentJsonSeed(type);

        if (!result.success) {
          // 400 Bad Request if they passed an invalid equipment or the file is missing
          const isValidationError = result.error?.includes('[Validation Failure]');
          const statusCode = isValidationError ? 400 : 500;
          return reply.status(statusCode).send(result);
        }



        // 200 OK for successful data retrieval (201 is typically reserved for "Created")
        return reply.status(200).send(result);

      } catch (error: any) {
        // 500 Internal Server Error for actual system/filesystem failures
        return reply.status(500).send({
          error: 'Failed to read unified configuration entity record from seed matrix data paths.',
          details: error.message
        });
      }
    });

  // POST /dev/api/write-equipment
  fastify.post(
    '/dev/api/write-equipment',
    {
      schema: {
        tags: ['dev'],
        summary: 'Append equipment seed data',
        description: 'Appends new equipment records directly to target seed matrix files.',
        response: {
          201: {
            description: 'Equipment seed data created/updated successfully',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        const result = await appendEquipmentJsonSeed(request.body);
        return reply.status(201).send(result);
      } catch (error: any) {
        fastify.log.error(error);
        return reply.status(500).send({
          error: 'Failed to write unified configuration entity record onto seed matrix data paths.',
          details: error.message
        });
      }
    });


  fastify.get<{ Querystring: DevSeedQuery }>(
    '/dev/api/get-enemies',
    {
      schema: {
        tags: ['dev'],
        summary: 'Get enemy data',
        description: 'Retrieves record data from the enemy database by ship type or category.',
        querystring: seedQuerySchema,
        response: {
          200: {
            description: 'Data successfully retrieved',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        const { type = 'any' } = request.query;
        console.log(`[Get Enemies Route] Requesting category: "${type}"`);

        const result = await grabEnemyJsonSeed(type);
        console.log(result)
        if (!result.success) {
          // Return 400 for user input validation errors, 500 for missing files/IO errors
          const isValidationError = result.error?.includes('[Validation Failure]');
          const statusCode = isValidationError ? 400 : 500;
          return reply.status(statusCode).send(result);
        }

        return reply.status(200).send(result);
      } catch (error: any) {
        return reply.status(500).send({
          error: 'Failed to read unified configuration entity record from seed matrix data paths.',
          details: error.message
        });
      }
    }
  );

  // POST /dev/api/write-enemy
  fastify.post(
    '/dev/api/write-enemy',
    {
      schema: {
        tags: ['dev'],
        summary: 'Append enemy seed data',
        description: 'Appends new enemy records directly to target seed matrix files.',
        response: {
          201: {
            description: 'Enemy seed data created/updated successfully',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        const result = await appendEnemyJsonSeed(request.body);
        return reply.status(201).send(result);
      } catch (error: any) {
        fastify.log.error(error);
        return reply.status(500).send({
          error: 'Failed to write unified configuration entity record onto seed matrix data paths.',
          details: error.message
        });
      }
    });

  fastify.get<{ Querystring: WorldSeedQuery }>(
    '/dev/api/get-worlds-and-stages',
    {
      schema: {
        tags: ['dev'],
        summary: 'Get world and stage data',
        description: 'Retrieves record data from the world seed json database files by world id.',
        querystring: worldSeedQuerySchema,
        response: {
          200: {
            description: 'Data successfully retrieved',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        const { ids = 'any' } = request.query;

        // Normalize comma-separated strings (e.g. "1,2") into an array while preserving "any" or single IDs
        const normalizedIds =
          typeof ids === 'string' && ids.includes(',')
            ? ids.split(',').map((id) => id.trim()).filter(Boolean)
            : ids;

        console.log(`[Get World Route] Requesting world id(s):`, normalizedIds);

        const result = await grabWorldJsonSeed(normalizedIds);
        if (!result.success) {
          const isValidationError = result.error?.includes('[Validation Failure]');
          const statusCode = isValidationError ? 400 : 500;
          return reply.status(statusCode).send(result);
        }

        return reply.status(200).send(result);
      } catch (error: any) {
        return reply.status(500).send({
          error: 'Failed to read unified configuration entity record from seed matrix data paths.',
          details: error.message
        });
      }
    }
  );


  fastify.post(
    '/dev/api/write-worlds-and-stages',
    {
      schema: {
        tags: ['dev'],
        summary: 'Append world seed data',
        description: 'Appends new world records directly to target seed matrix files.',
        response: {
          201: {
            description: 'World seed data created/updated successfully',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        const result = await appendWorldJsonSeed(request.body);
        return reply.status(201).send(result);
      } catch (error: any) {
        fastify.log.error(error);
        return reply.status(500).send({
          error: 'Failed to write unified configuration entity record onto seed matrix data paths.',
          details: error.message
        });
      }
    });


    fastify.get(
    '/dev/api/get-expeditions',
    {
      schema: {
        tags: ['dev'],
        summary: 'Get expeditions',
        description: 'Retrieves expedition records.',
        response: {
          200: {
            description: 'Data successfully retrieved',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (_request, reply) => {
      try {
        // TODO: Load expeditions from your store/service
        const expeditions = await grabExpeditionsJsonSeed();
        if (!expeditions.success) {
          const statusCode = expeditions.error?.includes('[File System Error]')
            ? 404
            : expeditions.error?.includes('[Malformed JSON Error]')
              ? 400
              : 500;
          return reply.status(statusCode).send(expeditions);
        }

        return reply.status(200).send({
          success: true,
          expeditions
        });
      } catch (error: any) {
        return reply.status(500).send({
          success: false,
          error: 'Failed to retrieve expeditions.',
          details: error.message
        });
      }
    }
  );
  
  fastify.post(
    '/dev/api/write-expeditions',
    {
      schema: {
        tags: ['dev'],
        summary: 'Write expedition data',
        description: 'Creates or updates expedition records.',
        response: {
          201: {
            description: 'Expedition data created/updated successfully',
            type: 'object',
            additionalProperties: true
          },
          ...standardErrorResponses
        }
      }
    },
    async (request, reply) => {
      try {
        // TODO: Persist request.body to your expedition store/service
        const result = {
          success: true,
          expedition: request.body
        };

        return reply.status(201).send(result);
      } catch (error: any) {
        fastify.log.error(error);
        return reply.status(500).send({
          error: 'Failed to write expedition record.',
          details: error.message
        });
      }
    }
  );
}