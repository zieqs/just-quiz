import type { DatabaseSync } from "node:sqlite";
import { generateId } from "~~/shared/id";

export interface StoredUser {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  createdAt: number;
}

export interface AuthRepository {
  createUser(input: { email: string; username: string; passwordHash: string }): StoredUser;
  getUserByEmail(email: string): StoredUser | null;
  getUserByUsername(username: string): StoredUser | null;
  getUserById(id: string): StoredUser | null;
  createSession(input: { tokenHash: string; userId: string; expiresAt: number }): void;
  getUserBySession(tokenHash: string): StoredUser | null;
  deleteSession(tokenHash: string): boolean;
  deleteExpiredSessions(now?: number): number;
}

type UserRow = {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  created_at: number;
};

const toStoredUser = (row: UserRow): StoredUser => ({
  id: row.id,
  email: row.email,
  username: row.username,
  passwordHash: row.password_hash,
  createdAt: row.created_at,
});

export const createAuthRepository = (db: DatabaseSync): AuthRepository => {
  const getUserById = (id: string): StoredUser | null => {
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
    return row ? toStoredUser(row) : null;
  };

  const getUserByEmail = (email: string): StoredUser | null => {
    // The email column is COLLATE NOCASE, so this lookup is case-insensitive.
    const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as
      | UserRow
      | undefined;
    return row ? toStoredUser(row) : null;
  };

  const getUserByUsername = (username: string): StoredUser | null => {
    // The username column is COLLATE NOCASE, so this lookup is case-insensitive.
    const row = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as
      | UserRow
      | undefined;
    return row ? toStoredUser(row) : null;
  };

  const createUser = (input: {
    email: string;
    username: string;
    passwordHash: string;
  }): StoredUser => {
    const id = generateId();
    const now = Date.now();

    db.prepare(
      `INSERT INTO users (id, email, username, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, input.email, input.username, input.passwordHash, now);

    return getUserById(id)!;
  };

  const createSession = (input: {
    tokenHash: string;
    userId: string;
    expiresAt: number;
  }): void => {
    db.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES (?, ?, ?, ?)`
    ).run(input.tokenHash, input.userId, Date.now(), input.expiresAt);
  };

  const getUserBySession = (tokenHash: string): StoredUser | null => {
    const row = db
      .prepare(
        `SELECT u.* FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`
      )
      .get(tokenHash, Date.now()) as UserRow | undefined;
    return row ? toStoredUser(row) : null;
  };

  const deleteSession = (tokenHash: string): boolean => {
    const result = db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return Number(result.changes) > 0;
  };

  const deleteExpiredSessions = (now = Date.now()): number => {
    const result = db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    return Number(result.changes);
  };

  return {
    createUser,
    getUserByEmail,
    getUserByUsername,
    getUserById,
    createSession,
    getUserBySession,
    deleteSession,
    deleteExpiredSessions,
  };
};
