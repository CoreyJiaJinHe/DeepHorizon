import { index, integer, pgTable, serial, text, timestamp ,unique} from "drizzle-orm/pg-core";
export interface User {
  id: number;
  username: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// 1. AUTHENTICATION SESSIONS LAYER (Web/API)
// ==========================================

export const activeUserSessions = pgTable("active_user_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }).unique(),
  sessionTokenHash: text("session_token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userIdx: unique("active_sessions_user_id_unique").on(t.userId),
}));

export const userSessions = pgTable("user_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  sessionTokenHash: text("session_token_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (t) => ({
  userIdx: index("user_sessions_user_id_idx").on(t.userId),
  tokenIdx: index("user_sessions_token_hash_idx").on(t.sessionTokenHash),
  expiresAtIdx: index("user_sessions_expires_at_idx").on(t.expiresAt),
}));

// // --- NEW TABLE: Active Sessions ---
// // This table holds ONLY the currently valid session for each user.
// export const activeUserSessions = pgTable("active_user_sessions", {
//   id: serial("id").primaryKey(),
//   userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }).unique(), // Enforces 1:1
//   sessionTokenHash: text("session_token_hash").notNull(),
//   expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
//   createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
// }, (t) => ({
//   userIdx: unique("active_sessions_user_id_unique").on(t.userId), // Explicit unique constraint
// }));


// export const userSessions = pgTable("user_sessions", {
//   id: serial("id").primaryKey(),
//   userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
//   sessionTokenHash: text("session_token_hash").notNull().unique(),
//   createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
//   expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
//   revokedAt: timestamp("revoked_at", { withTimezone: true }),
// }, (t) => ({
//   userIdx: index("user_sessions_user_id_idx").on(t.userId),
//   expiresAtIdx: index("user_sessions_expires_at_idx").on(t.expiresAt),
// }));


// ==========================================
// 2. GAMEPLAY SESSIONS LAYER (In-Game Activity)
// ==========================================

export const activeGameSessions = pgTable("active_game_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }).unique(), // Strict 1 active game instance
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  // userIdx: unique("active_game_sessions_user_id_unique").on(t.userId),
}));

export const gameSessions = pgTable("game_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }).notNull(),
}, (t) => ({
  userIdx: index("game_sessions_user_id_idx").on(t.userId),
  endedAtIdx: index("game_sessions_ended_at_idx").on(t.endedAt), // Fast lookup for last session end
}));

// ==========================================
// TYPES & INTERFACES
// ==========================================

export interface UserSession {
  id: number;
  userId: number;
  sessionTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

// New type for active sessions
export interface ActiveUserSession {
  id: number;
  userId: number;
  sessionTokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface ActiveGameSession {
  id: number;
  userId: number;
  createdAt: Date;
}

export interface GameSession {
  id: number;
  userId: number;
  startedAt: Date;
  endedAt: Date;
}