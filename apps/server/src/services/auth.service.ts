import { eq } from 'drizzle-orm';
import { users, userSessions, activeUserSessions } from '../db/schema';
import { db } from '../db/client'; // Adjust path to your drizzle client
import argon2 from 'argon2';
import { randomBytes , createHash} from 'crypto';


class AuthError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'AuthError';
    }
}

export class AuthService {
    private static hashToken(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }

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
        // 1. Handle existing active session: Move it to history before creating a new one
        const existingActiveSession = await db
            .select()
            .from(activeUserSessions)
            .where(eq(activeUserSessions.userId, user.id))
            .limit(1);

        if (existingActiveSession.length > 0) {
            const oldSession = existingActiveSession[0];
            // Archive the old active session to the history table
            await db.insert(userSessions).values({
                userId: oldSession.userId,
                sessionTokenHash: oldSession.sessionTokenHash,
                expiresAt: oldSession.expiresAt,
                revokedAt: new Date(), // Mark as revoked in history
            });
            // Remove from active table
            await db
                .delete(activeUserSessions)
                .where(eq(activeUserSessions.userId, user.id));
        }

        // 2. Create new active session
        const sessionToken = randomBytes(32).toString('hex');
        const sessionTokenHash = this.hashToken(sessionToken);

        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 24);

        await db.insert(activeUserSessions).values({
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


        // 1. Find the active session
        const [activeSession] = await db
            .select()
            .from(activeUserSessions)
            .where(eq(activeUserSessions.sessionTokenHash, sessionTokenHash))
            .limit(1);

        if (!activeSession) {
            // Session not found in active table (already logged out or expired)
            return;
        }

        // 2. Move to history
        await db.insert(userSessions).values({
            userId: activeSession.userId,
            sessionTokenHash: activeSession.sessionTokenHash,
            expiresAt: activeSession.expiresAt,
            revokedAt: new Date(),
        });

        // 3. Delete from active table
        await db
            .delete(activeUserSessions)
            .where(eq(activeUserSessions.id, activeSession.id));
    }

    static async getCurrentUser(sessionToken: string) {
        const sessionTokenHash = this.hashToken(sessionToken);

        // 1. Check the ACTIVE table only
        const [activeSession] = await db
            .select({
                user: users,
                session: activeUserSessions,
            })
            .from(activeUserSessions)
            .innerJoin(users, eq(activeUserSessions.userId, users.id))
            .where(eq(activeUserSessions.sessionTokenHash, sessionTokenHash))
            .limit(1);

        if (!activeSession) {
            return null;
        }

        // 2. Check expiration
        if (activeSession.session.expiresAt < new Date()) {
            // If expired, we should probably clean it up, but for now just return null
            // Optionally: You could auto-logout here by moving to history
            return null;
        }

        return activeSession.user;
    }
}