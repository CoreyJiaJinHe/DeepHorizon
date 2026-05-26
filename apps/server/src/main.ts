import "dotenv/config";

import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify from "fastify";

import {
  fleetPlaceholderListSchema,
  healthResponseSchema,
} from "@kancolle/shared";

const server = Fastify({ logger: true });

await server.register(cors, { origin: true, credentials: true });
await server.register(cookie);
await server.register(rateLimit, { max: 100, timeWindow: "1 minute" });

await server.register(swagger, {
  openapi: {
    info: {
      title: "Kancolle Clone API",
      version: "0.1.0",
    },
  },
});

await server.register(swaggerUi, {
  routePrefix: "/docs",
});

server.get("/health", async () => {
  return healthResponseSchema.parse({ ok: true, service: "server" });
});

server.get(
  "/api/fleets/placeholder",
  {
    schema: {
      tags: ["fleet"],
      summary: "Get placeholder fleet list",
      response: {
        200: {
          type: "object",
          properties: {
            fleets: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  shipCount: { type: "integer", minimum: 0 },
                  status: {
                    type: "string",
                    enum: ["idle", "sortie", "expedition"],
                  },
                },
                required: ["id", "name", "shipCount", "status"],
              },
            },
          },
          required: ["fleets"],
        },
      },
    },
  },
  async () => {
    return fleetPlaceholderListSchema.parse({
      fleets: [
        {
          id: "fleet-1",
          name: "First Fleet",
          shipCount: 0,
          status: "idle",
        },
      ],
    });
  }
);

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";

await server.listen({ port, host });
