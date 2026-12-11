import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { openDatabase } from "~~/server/utils/db";
import { runMigrations } from "~~/server/utils/migrations";
import { createAuthRepository } from "~~/server/utils/authRepository";

let db: DatabaseSync;
let repo: ReturnType<typeof createAuthRepository>;

const user = (overrides: Record<string, string> = {}) => ({
  email: "ada@example.com",
  username: "ada",
  passwordHash: "stored-hash",
  ...overrides,
});

beforeEach(() => {
  db = openDatabase(":memory:");
  runMigrations(db);
  repo = createAuthRepository(db);
});

afterEach(() => db.close());

describe("authRepository", () => {
  it("creates a user and finds it by email case-insensitively", () => {
    const created = repo.createUser(user());

    expect(created.id).toBeTruthy();
    expect(created.createdAt).toEqual(expect.any(Number));
    expect(repo.getUserByEmail("ADA@EXAMPLE.COM")?.id).toBe(created.id);
  });

  it("finds a user by id", () => {
    const created = repo.createUser(user());

    expect(repo.getUserById(created.id)?.username).toBe("ada");
  });

  it("finds a user by username case-insensitively", () => {
    const created = repo.createUser(user());

    expect(repo.getUserByUsername("ADA")?.id).toBe(created.id);
  });

  it("returns null for unknown emails, usernames, and ids", () => {
    expect(repo.getUserByEmail("nobody@example.com")).toBeNull();
    expect(repo.getUserByUsername("nobody")).toBeNull();
    expect(repo.getUserById("missing")).toBeNull();
  });

  it("rejects duplicate emails and usernames", () => {
    repo.createUser(user());

    // The service matches these messages to report a friendly conflict.
    expect(() => repo.createUser(user({ username: "other" }))).toThrow(
      /UNIQUE constraint failed: users\.email/
    );
    expect(() => repo.createUser(user({ email: "other@example.com" }))).toThrow(
      /UNIQUE constraint failed: users\.username/
    );
  });

  it("resolves a user from a live session token hash", () => {
    const created = repo.createUser(user());
    repo.createSession({ tokenHash: "live", userId: created.id, expiresAt: Date.now() + 60_000 });

    expect(repo.getUserBySession("live")?.id).toBe(created.id);
  });

  it("ignores expired sessions", () => {
    const created = repo.createUser(user());
    repo.createSession({ tokenHash: "expired", userId: created.id, expiresAt: Date.now() - 1 });

    expect(repo.getUserBySession("expired")).toBeNull();
  });

  it("deletes a session", () => {
    const created = repo.createUser(user());
    repo.createSession({ tokenHash: "live", userId: created.id, expiresAt: Date.now() + 60_000 });

    expect(repo.deleteSession("live")).toBe(true);
    expect(repo.getUserBySession("live")).toBeNull();
    expect(repo.deleteSession("live")).toBe(false);
  });

  it("deletes only expired sessions", () => {
    const created = repo.createUser(user());
    repo.createSession({ tokenHash: "live", userId: created.id, expiresAt: Date.now() + 60_000 });
    repo.createSession({ tokenHash: "dead", userId: created.id, expiresAt: Date.now() - 1 });

    expect(repo.deleteExpiredSessions()).toBe(1);
    expect(repo.getUserBySession("live")).not.toBeNull();
    expect(repo.getUserBySession("dead")).toBeNull();
  });

  it("cascades sessions when the user is deleted", () => {
    const created = repo.createUser(user());
    repo.createSession({ tokenHash: "live", userId: created.id, expiresAt: Date.now() + 60_000 });

    db.prepare("DELETE FROM users WHERE id = ?").run(created.id);

    expect(repo.getUserBySession("live")).toBeNull();
  });
});
