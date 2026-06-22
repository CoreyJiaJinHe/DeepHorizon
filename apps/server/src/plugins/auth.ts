import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fastifyPlugin from 'fastify-plugin'; // Import fastify-plugin

import { AuthService } from '../services/auth.service';
import { User } from '../db/schema'; // Import your actual User type/interface


// Wrap your plugin function with fastify-plugin
export const authPlugin = fastifyPlugin(async function (fastify: FastifyInstance, options: any) {
    // Add the hook directly to the root scope
    fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
        const sessionToken = request.cookies?.session;
        // console.log("[AuthPlugin] RAW HTTP COOKIE HEADER:", request.headers.cookie);
        // console.log("[AuthPlugin] request.cookies OBJECT:", request.cookies);

        if (!sessionToken) {
            const error = new Error('No session token');
            (error as any).statusCode = 401;
            throw error;
        }

        const user = await AuthService.getCurrentUser(sessionToken);
        //console.log("[AuthPlugin] Result from DB search for user session:", user);
        if (!user) {
            const error = new Error('Invalid or expired session');
            (error as any).statusCode = 401;
            throw error;
        }

        request.user = user;
    });
});

// Declare the types for the root scope
declare module 'fastify' {
    interface FastifyInstance {
        authenticate: (request: any, reply: any) => Promise<void>;
    }
    interface FastifyRequest {
        user: User;
    }
}