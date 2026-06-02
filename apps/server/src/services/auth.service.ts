import { eq } from 'drizzle-orm';
import { users, userSessions } from '../db/schema';
import { db } from '../db/client'; // Adjust path to your drizzle client
import argon2 from 'argon2';
import { randomBytes } from 'crypto';


class AuthError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'AuthError';
    }
}

export class AuthService {
    static async register(username: string, password: string) {
        const existingUser = await db
            .select()
            .from(users)
            .where(eq(users.username, username))
            .limit(1);

        if (existingUser.length > 0) {
            throw new AuthError('Username already taken');
        }

        const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

        const [newUser] = await db
            .insert(users)
            .values({
                username,
                passwordHash,
            })
            .returning({ id: users.id, username: users.username });

        return newUser;
    }

    static async login(username: string, password: string) {
        const [user] = await db
            .select()
            .from(users)
            .where(eq(users.username, username))
            .limit(1);

        if (!user) {
            // Generic error to prevent username enumeration
            throw new AuthError('Invalid credentials');
        }

        const isValid = await argon2.verify(user.passwordHash, password);
        if (!isValid) {
            throw new AuthError('Invalid credentials');
        }

        await db
            .update(userSessions)
            .set({ revokedAt: new Date() })
            .where(eq(userSessions.userId, user.id));

        const sessionToken = randomBytes(32).toString('hex');
        const sessionTokenHash = await argon2.hash(sessionToken);

        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 24);

        await db.insert(userSessions).values({
            userId: user.id,
            sessionTokenHash,
            expiresAt,
        });

        return {
            userId: user.id,
            sessionToken,
        };
    }

    static async logout(sessionToken: string) {
        const sessionTokenHash = await argon2.hash(sessionToken);

        await db
            .update(userSessions)
            .set({ revokedAt: new Date() })
            .where(eq(userSessions.sessionTokenHash, sessionTokenHash));
    }

    static async getCurrentUser(sessionToken: string) {
        const sessionTokenHash = await argon2.hash(sessionToken);

        const [session] = await db
            .select({
                user: users,
                session: userSessions,
            })
            .from(userSessions)
            .innerJoin(users, eq(userSessions.userId, users.id))
            .where(eq(userSessions.sessionTokenHash, sessionTokenHash))
            .limit(1);

        if (!session) {
            return null;
        }

        // Check expiration and revocation
        if (session.session.revokedAt || session.session.expiresAt < new Date()) {
            return null;
        }

        return session.user;
    }
}