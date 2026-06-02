import "dotenv/config";

import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify from "fastify";
import sensible from '@fastify/sensible';

import {
  fleetPlaceholderListSchema,
  healthResponseSchema,
} from "@kancolle/shared";

// Import the newly created auth modules
import { authRoutes } from "./routes/auth.routes";
import { authPlugin } from "./plugins/auth";

const server = Fastify({ logger: true });

// Register sensible plugin
await server.register(sensible);
// 1. Register Core Plugins
await server.register(cors, {
  origin: 'http://localhost:5173',
  credentials: true
});
await server.register(cookie);
await server.register(rateLimit, { max: 100, timeWindow: "1 minute" });

// 2. Register Swagger
await server.register(swagger, {
  openapi: {
    info: {
      title: "Kancolle Clone API",
      version: "0.1.0",
    },
  },
});

// Manually create the JSON route
await server.register(swaggerUi, {
  routePrefix: '/documentation',
  uiConfig: {
    docExpansion: 'full',
    deepLinking: false
  },
});
const documentationAliases = ['/docs', '/documentations', '/api-docs'];
documentationAliases.forEach(path => {
  server.get(path, async (request, reply) => {
    return reply.redirect('/documentation');
  });
});




// await server.register(swaggerUi, {
//   routePrefix: "/docs",
// });


// 3. Register Auth Plugin
// This registers the 'authenticate' hook and ensures cookie parsing is ready for auth routes
await server.register(authPlugin);

// 4. Register Auth Routes
// This registers /user/register, /user/login, /user/logout, and /user/me
await server.register(authRoutes);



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


server.get("/api/echo", async (request) => {
  const message = (request.query as { message?: string }).message ?? "Hello, world!";
  return { message };
});

server.get("/api/error", async () => {
  throw new Error("This is a test error");
});




const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";

await server.listen({ port, host });
