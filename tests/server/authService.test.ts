import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { openDatabase } from "~~/server/utils/db";
import { runMigrations } from "~~/server/utils/migrations";
import { createAuthRepository } from "~~/server/utils/authRepository";
import { createAuthService } from "~~/server/utils/authService";
import { hashPassword } from "~~/server/utils/password";

const PASSWORD = "password123";
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

let db: DatabaseSync;
let repo: ReturnType<typeof createAuthRepository>;
let service: ReturnType<typeof createAuthService>;
let userId: string;

beforeEach(async () => {
  db = openDatabase(":memory:");
  runMigrations(db);
  repo = createAuthRepository(db);
  service = createAuthService(repo);

  const user = repo.createUser({
    email: "ada@example.com",
    username: "ada",
    passwordHash: await hashPassword(PASSWORD),
  });
  userId = user.id;
});

afterEach(() => db.close());

describe("authService.login", () => {
  it("returns a session token and a public user on valid credentials", async () => {
    const result = await service.login({ email: "ada@example.com", password: PASSWORD });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.user).toEqual({
      id: userId,
      email: "ada@example.com",
      username: "ada",
      createdAt: expect.any(Number),
    });
    expect(result.value.user).not.toHaveProperty("passwordHash");
    expect(result.value.token).toBeTruthy();
    expect(result.value.expiresAt).toBeGreaterThan(Date.now());
  });

  it("accepts the email in a different case", async () => {
    const result = await service.login({ email: "ADA@EXAMPLE.COM", password: PASSWORD });

    expect(result.ok).toBe(true);
  });

  it("rejects a wrong password with a generic 401", async () => {
    const result = await service.login({ email: "ada@example.com", password: "wrong" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(401);
    expect(result.errors).toEqual(["Invalid email or password."]);
  });

  it("returns the same error for an unknown email", async () => {
    const result = await service.login({ email: "nobody@example.com", password: PASSWORD });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(401);
    expect(result.errors).toEqual(["Invalid email or password."]);
  });

  it("rejects invalid input with a 400 before looking up the user", async () => {
    const result = await service.login({ email: "not-an-email", password: "" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(400);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe("authService sessions", () => {
  it("resolves a user from a created session", () => {
    const { token } = service.createSession(userId);

    expect(service.getSessionUser(token)).toEqual(
      expect.objectContaining({ id: userId, username: "ada" })
    );
  });

  it("returns null for unknown or empty tokens", () => {
    expect(service.getSessionUser("unknown")).toBeNull();
    expect(service.getSessionUser("")).toBeNull();
  });

  it("invalidates the session on logout", () => {
    const { token } = service.createSession(userId);

    service.logout(token);

    expect(service.getSessionUser(token)).toBeNull();
  });

  it("does not resolve expired sessions", () => {
    repo.createSession({
      tokenHash: hashToken("expired"),
      userId,
      expiresAt: Date.now() - 1,
    });

    expect(service.getSessionUser("expired")).toBeNull();
  });

  it("cleans up expired sessions when creating a new one", () => {
    repo.createSession({
      tokenHash: hashToken("expired"),
      userId,
      expiresAt: Date.now() - 1,
    });

    service.createSession(userId);

    const row = db
      .prepare("SELECT COUNT(*) AS n FROM sessions WHERE expires_at <= ?")
      .get(Date.now()) as { n: number };
    expect(row.n).toBe(0);
  });
});

describe("authService.register", () => {
  // The seeded account from beforeEach is ada@example.com / "ada".
  const input = { username: "grace", email: " Grace@Example.com ", password: "password123" };

  const countUsers = () =>
    (db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;

  const registerOk = async (overrides: Partial<typeof input> = {}) => {
    const result = await service.register({ ...input, ...overrides });
    if (!result.ok) throw new Error(result.errors.join(", "));
    return result.value;
  };

  it("saves the account and starts a session for it", async () => {
    const before = countUsers();
    const { user, token, expiresAt } = await registerOk();

    expect(countUsers()).toBe(before + 1);
    expect(user).toEqual({
      id: expect.any(String),
      // Trimmed and lowercased exactly like the login lookup.
      email: "grace@example.com",
      username: "grace",
      createdAt: expect.any(Number),
    });
    expect(user).not.toHaveProperty("passwordHash");
    expect(service.getSessionUser(token)?.id).toBe(user.id);
    expect(expiresAt).toBeGreaterThan(Date.now());
  });

  it("stores only a scrypt hash, never the password", async () => {
    const { user } = await registerOk();

    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as {
      password_hash: string;
    };
    expect(row.password_hash.startsWith("scrypt$")).toBe(true);
    expect(row.password_hash).not.toContain(input.password);
  });

  it("lets the new account log in straight afterwards, in any email case", async () => {
    const { user } = await registerOk();

    const result = await service.login({ email: "GRACE@example.com", password: input.password });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.user.id).toBe(user.id);
  });

  it("keeps a password with symbols and spaces verbatim", async () => {
    const password = " p@ss w0rd&*_! ";
    await registerOk({ password });

    await expect(service.login({ email: "grace@example.com", password })).resolves.toMatchObject({
      ok: true,
    });
    await expect(service.login({ email: "grace@example.com", password: password.trim() })).resolves.toMatchObject({
      ok: false,
      status: 401,
    });
  });

  it("accepts a password of exactly the minimum length", async () => {
    for (const [index, password] of ["abc123", "!@#$%^"].entries()) {
      const result = await service.register({
        ...input,
        username: `user-${index}`,
        email: `user-${index}@example.com`,
        password,
      });

      expect(result).toMatchObject({ ok: true });
    }
  });

  it("rejects a short password with a 400 and writes nothing", async () => {
    const before = countUsers();

    const result = await service.register({ ...input, password: "12345" });

    expect(result).toEqual({
      ok: false,
      status: 400,
      errors: ["Password must be at least 6 characters."],
    });
    expect(countUsers()).toBe(before);
  });

  it("reports every invalid field at once with a 400", async () => {
    const result = await service.register({ username: " ", email: "nope", password: "" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(400);
    expect(result.errors).toEqual([
      "Username is required.",
      "Enter a valid email address.",
      "Password must be at least 6 characters.",
    ]);
  });

  it("rejects an email that is already registered, regardless of case", async () => {
    const before = countUsers();

    const result = await service.register({ ...input, email: "ADA@EXAMPLE.COM" });

    expect(result).toEqual({
      ok: false,
      status: 409,
      errors: ["An account with this email already exists."],
    });
    expect(countUsers()).toBe(before);
  });

  it("rejects a username that is already taken, regardless of case", async () => {
    const result = await service.register({ ...input, username: "Ada" });

    expect(result).toEqual({
      ok: false,
      status: 409,
      errors: ["This username is already taken."],
    });
  });

  it("reports a taken email and a taken username together", async () => {
    const result = await service.register({ ...input, email: "ada@example.com", username: "ada" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(409);
    expect(result.errors).toEqual([
      "An account with this email already exists.",
      "This username is already taken.",
    ]);
  });

  it("reports a unique-index violation from the repository as a conflict", async () => {
    const violation = new Error("SQLITE_CONSTRAINT_UNIQUE: UNIQUE constraint failed: users.email");
    const racing = createAuthService({ ...repo, createUser: () => { throw violation; } });

    const result = await racing.register(input);

    expect(result).toEqual({
      ok: false,
      status: 409,
      errors: ["An account with this email already exists."],
    });
  });

  it("rethrows unexpected repository errors", async () => {
    const failure = new Error("disk I/O error");
    const broken = createAuthService({ ...repo, createUser: () => { throw failure; } });

    await expect(broken.register(input)).rejects.toBe(failure);
  });
});
