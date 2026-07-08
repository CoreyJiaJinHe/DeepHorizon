import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import '@fastify/sensible';
import { getMetaData, appendShipJsonSeed, grabShipJsonSeed, appendEquipmentJsonSeed, grabEquipmentJsonSeed } from '../services/developer.service'

export async function devRoutes(fastify: FastifyInstance) {

  // GET /dev/api/dev-metadata
  fastify.get('/dev/api/dev-metadata', async (request, reply) => {
    try {
      const metadata = await getMetaData();
      return reply.status(200).send(metadata);
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Database schema generation routine failed.' });
    }
  });

  fastify.get('/dev/api/get-ships', async (request, reply) => {
    try {
      console.log("Attempting to get ship data from json.")
      // Extract 'type' from the URL query string (e.g., /dev/api/get-ships?type=cargo)
      const { type } = request.query as { type?: string };
      console.log(type)

      const result = await grabShipJsonSeed(type);

      if (!result.success) {
        // 400 Bad Request if they passed an invalid ship type or the file is missing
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
  });


  // POST /dev/api/ships
  fastify.post('/dev/api/ships', async (request, reply) => {
    try {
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

  fastify.get('/dev/api/get-equipment', async (request, reply) => {
    try {
      console.log("Attempting to get equipment from json.")
      // Extract 'type' from the URL query string (e.g., /dev/api/get-equipment?type=cargo)
      const { type } = request.query as { type?: string };
      console.log(type)

      const result = await grabEquipmentJsonSeed(type);

      if (!result.success) {
        // 400 Bad Request if they passed an invalid equipment or the file is missing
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
  });

  fastify.post('/dev/api/equipment', async (request, reply) => {
    try {
      // Pass the form body payload straight into the JSON writing engine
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

}