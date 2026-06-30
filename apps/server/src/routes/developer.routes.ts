import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import '@fastify/sensible';
import { getMetaData, appendShipJsonSeed } from '../services/developer.service'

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
}