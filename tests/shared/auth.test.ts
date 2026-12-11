import { describe, expect, it } from "vitest";
import {
  MAX_USERNAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  normalizeLogin,
  normalizeRegister,
  validateLogin,
  validateRegistration,
} from "~~/shared/auth";

describe("normalizeLogin", () => {
  it("trims and lowercases the email and keeps the password verbatim", () => {
    expect(normalizeLogin({ email: "  Ada@Example.COM ", password: " Secret " })).toEqual({
      email: "ada@example.com",
      password: " Secret ",
    });
  });

  it("returns empty strings for non-object input", () => {
    expect(normalizeLogin(null)).toEqual({ email: "", password: "" });
  });
});

describe("validateLogin", () => {
  it("accepts a valid email and non-empty password", () => {
    expect(validateLogin({ email: "ada@example.com", password: "password123" })).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("rejects a malformed email and an empty password together", () => {
    const result = validateLogin({ email: "not-an-email", password: "" });

    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(2);
  });

  it("rejects a missing email", () => {
    const result = validateLogin({ password: "password123" });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(["Email is required."]);
  });
});

describe("normalizeRegister", () => {
  it("trims the username, normalises the email like login, and keeps the password verbatim", () => {
    expect(
      normalizeRegister({ username: "  Ada ", email: " Ada@Example.COM ", password: " p@ss w0rd! " })
    ).toEqual({ username: "Ada", email: "ada@example.com", password: " p@ss w0rd! " });
  });

  it("returns empty strings for non-object input", () => {
    expect(normalizeRegister(null)).toEqual({ username: "", email: "", password: "" });
  });
});

describe("validateRegistration", () => {
  const valid = { username: "ada", email: "ada@example.com", password: "password123" };

  it("accepts a valid username, email, and password", () => {
    expect(validateRegistration(valid)).toEqual({ valid: true, errors: [] });
  });

  it("accepts a password of exactly the minimum length", () => {
    const password = "a".repeat(MIN_PASSWORD_LENGTH);

    expect(MIN_PASSWORD_LENGTH).toBe(6);
    expect(validateRegistration({ ...valid, password }).valid).toBe(true);
  });

  it("accepts passwords made only of symbols, numbers, words, or a mix", () => {
    for (const password of ["!@#$%^", "123456", "words are fine too", "p@ss w0rd&*!"]) {
      expect(validateRegistration({ ...valid, password })).toEqual({ valid: true, errors: [] });
    }
  });

  it("rejects any password shorter than the minimum", () => {
    for (const password of ["", "abc", "a".repeat(MIN_PASSWORD_LENGTH - 1)]) {
      expect(validateRegistration({ ...valid, password })).toEqual({
        valid: false,
        errors: ["Password must be at least 6 characters."],
      });
    }
  });

  it("measures the password as typed instead of trimming it", () => {
    // Seven characters including the spaces; trimming first would leave five.
    expect(validateRegistration({ ...valid, password: " abcde " }).valid).toBe(true);
  });

  it("rejects a missing or blank username", () => {
    const expected = { valid: false, errors: ["Username is required."] };

    expect(validateRegistration({ ...valid, username: "   " })).toEqual(expected);
    expect(validateRegistration({ email: valid.email, password: valid.password })).toEqual(expected);
  });

  it("rejects a username longer than the maximum", () => {
    expect(
      validateRegistration({ ...valid, username: "a".repeat(MAX_USERNAME_LENGTH + 1) })
    ).toEqual({ valid: false, errors: ["Username must be 32 characters or fewer."] });
    expect(validateRegistration({ ...valid, username: "a".repeat(MAX_USERNAME_LENGTH) }).valid).toBe(true);
  });

  it("rejects a missing or malformed email", () => {
    expect(validateRegistration({ ...valid, email: "" })).toEqual({
      valid: false,
      errors: ["Email is required."],
    });
    expect(validateRegistration({ ...valid, email: "not-an-email" })).toEqual({
      valid: false,
      errors: ["Enter a valid email address."],
    });
  });

  it("reports every problem at once", () => {
    const result = validateRegistration({ username: "", email: "", password: "" });

    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(3);
  });
});
