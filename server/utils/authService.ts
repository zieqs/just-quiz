import { createHash, randomBytes } from "node:crypto";
import type { PublicUser } from "~~/shared/auth";
import { normalizeLogin, normalizeRegister, validateLogin, validateRegistration } from "~~/shared/auth";
import { getDb } from "./db";
import { createAuthRepository, type AuthRepository, type StoredUser } from "./authRepository";
import { hashPassword, verifyPassword } from "./password";

export type AuthResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[]; status: number };

export interface AuthService {
  login(raw: unknown): Promise<AuthResult<{ user: PublicUser; token: string; expiresAt: number }>>;
  register(raw: unknown): Promise<AuthResult<{ user: PublicUser; token: string; expiresAt: number }>>;
  createSession(userId: string): { token: string; expiresAt: number };
  logout(token: string): void;
  getSessionUser(token: string): PublicUser | null;
}

const DEFAULT_TTL_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DUPLICATE_EMAIL_ERROR = "An account with this email already exists.";
const DUPLICATE_USERNAME_ERROR = "This username is already taken.";

/** Maps a unique-index violation on `users` to friendly errors, or null for any other error. */
const toConflictErrors = (error: unknown): string[] | null => {
  const message = error instanceof Error ? error.message : "";
  if (!message.includes("UNIQUE constraint failed")) return null;

  const errors: string[] = [];
  if (message.includes("users.email")) errors.push(DUPLICATE_EMAIL_ERROR);
  if (message.includes("users.username")) errors.push(DUPLICATE_USERNAME_ERROR);
  return errors.length > 0 ? errors : null;
};

const getTtlMs = (): number => {
  const days = Number(process.env.JUSTQUIZ_SESSION_TTL_DAYS);
  const validDays = Number.isFinite(days) && days > 0 ? days : DEFAULT_TTL_DAYS;
  return validDays * MS_PER_DAY;
};

const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

const toPublicUser = (user: StoredUser): PublicUser => ({
  id: user.id,
  email: user.email,
  username: user.username,
  createdAt: user.createdAt,
});

export const createAuthService = (repo: AuthRepository): AuthService => {
  // Hashing a dummy password when the user is unknown keeps the failed-login
  // path roughly constant-time, so it does not reveal whether an email exists.
  let dummyHash: Promise<string> | null = null;
  const getDummyHash = (): Promise<string> =>
    (dummyHash ??= hashPassword("justquiz-dummy-password"));

  const createSession = (userId: string): { token: string; expiresAt: number } => {
    repo.deleteExpiredSessions();

    const token = randomBytes(32).toString("base64url");
    const expiresAt = Date.now() + getTtlMs();
    repo.createSession({ tokenHash: hashToken(token), userId, expiresAt });

    return { token, expiresAt };
  };

  const login = async (
    raw: unknown
  ): Promise<AuthResult<{ user: PublicUser; token: string; expiresAt: number }>> => {
    const normalized = normalizeLogin(raw);
    const validation = validateLogin(normalized);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors, status: 400 };
    }

    const user = repo.getUserByEmail(normalized.email);
    const storedHash = user?.passwordHash ?? (await getDummyHash());
    const passwordMatches = await verifyPassword(normalized.password, storedHash);

    if (!user || !passwordMatches) {
      return { ok: false, errors: ["Invalid email or password."], status: 401 };
    }

    return {
      ok: true,
      value: { user: toPublicUser(user), ...createSession(user.id) },
    };
  };

  const register = async (
    raw: unknown
  ): Promise<AuthResult<{ user: PublicUser; token: string; expiresAt: number }>> => {
    const normalized = normalizeRegister(raw);
    const validation = validateRegistration(normalized);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors, status: 400 };
    }

    const passwordHash = await hashPassword(normalized.password);

    // Check for conflicts and insert without awaiting in between: node:sqlite is
    // synchronous, so no other request can claim the same email or username here.
    const conflicts: string[] = [];
    if (repo.getUserByEmail(normalized.email)) conflicts.push(DUPLICATE_EMAIL_ERROR);
    if (repo.getUserByUsername(normalized.username)) conflicts.push(DUPLICATE_USERNAME_ERROR);
    if (conflicts.length > 0) {
      return { ok: false, errors: conflicts, status: 409 };
    }

    let user: StoredUser;
    try {
      user = repo.createUser({
        email: normalized.email,
        username: normalized.username,
        passwordHash,
      });
    } catch (error) {
      // The unique indexes are the final guard; report a violation as a conflict.
      const insertConflicts = toConflictErrors(error);
      if (!insertConflicts) throw error;
      return { ok: false, errors: insertConflicts, status: 409 };
    }

    // Registration logs the visitor in straight away, exactly like login.
    return {
      ok: true,
      value: { user: toPublicUser(user), ...createSession(user.id) },
    };
  };

  const logout = (token: string): void => {
    if (token) repo.deleteSession(hashToken(token));
  };

  const getSessionUser = (token: string): PublicUser | null => {
    if (!token) return null;
    const user = repo.getUserBySession(hashToken(token));
    return user ? toPublicUser(user) : null;
  };

  return { login, register, createSession, logout, getSessionUser };
};

let instance: AuthService | null = null;

export const getAuthService = (): AuthService => {
  if (!instance) {
    instance = createAuthService(createAuthRepository(getDb()));
  }
  return instance;
};
