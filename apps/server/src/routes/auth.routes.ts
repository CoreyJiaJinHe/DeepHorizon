import { FastifyInstance } from 'fastify';
import { AuthService } from '../services/auth.service';
import { z } from 'zod';
import '@fastify/sensible';

// --- Define Schemas for Registration ---
const userRegisterSchema = z.object({
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(8),
});

const userLoginSchema = z.object({
  username: z.string(),
  password: z.string(),
});

export async function authRoutes(fastify: FastifyInstance) {
  // POST /auth/register
  fastify.post('/auth/register', async (request, reply) => {
    let parsedBody;
    try {
      parsedBody = userRegisterSchema.parse(request.body);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: error.issues.map((err) => ({
            field: err.path.join('.'),
            message: err.message,
          })),
        });
      }
      throw error;
    }

    const { username, password } = parsedBody;

    try {
      const user = await AuthService.register(username, password);
      return reply.status(201).send({ user: { id: user.id, username: user.username } });
    } catch (error: any) {
      // Log the error for debugging
      fastify.log.error(error, 'Registration failed');

      // Handle specific known errors
      if (error.message?.includes('Username already taken') || error.code === '23505') { // 23505 is PostgreSQL unique violation
        return reply.status(409).send({ error: 'Username already taken' });
      }

      // Generic error
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });


  // POST /auth/login
  fastify.post('/auth/login', async (request, reply) => {
    let parsedBody;
    try {
      parsedBody = userLoginSchema.parse(request.body);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: error.issues.map((err) => ({
            field: err.path.join('.'),
            message: err.message,
          })),
        });
      }
      throw error; // Re-throw if it's not a Zod error
    }

    const { username, password } = parsedBody;

    try {
      const { userId, sessionToken } = await AuthService.login(username, password);

      // Set HTTP-only cookie
      reply.setCookie('session', sessionToken, {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV !== 'production', // False in prod
        sameSite: 'lax',
        maxAge: 60 * 60 * 24, // 24 hours
      });

      return reply.send({ userId });
    } catch (error: any) {
      return reply.send(fastify.httpErrors.unauthorized(error.message));
    }
  });

  // POST /auth/logout
  fastify.post('/auth/logout', async (request, reply) => {
    const sessionToken = request.cookies.session;

    if (sessionToken) {
      await AuthService.logout(sessionToken);
      reply.clearCookie('session');
    }

    return reply.send({ message: 'Logged out' });
  });

  // GET /auth/me
  // const authenticate = fastify.authenticate;

  // if (!authenticate) {
  //   throw new Error('authenticate method not found on fastify instance');
  // }

  fastify.get('/auth/me', { preHandler: [fastify.authenticate] }, async (request) => {
    return request.user;
  });
}