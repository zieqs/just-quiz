// shared/auth.ts
// Auth types and validation shared by the Vue app and Nitro server.
// Covers login (email + password) and registration (username + email + password).

export interface PublicUser {
  id: string;
  email: string;
  username: string;
  createdAt: number;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
}

export interface AuthValidationResult {
  valid: boolean;
  errors: string[];
}

/** Minimum password length enforced at registration. Any characters are allowed. */
export const MIN_PASSWORD_LENGTH = 6;
/** Maximum username length, measured after trimming. */
export const MAX_USERNAME_LENGTH = 32;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Pushes an error when the email is missing or malformed. Shared by login and registration. */
const validateEmail = (email: unknown, errors: string[]): void => {
  if (typeof email !== "string" || !email.trim()) {
    errors.push("Email is required.");
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.push("Enter a valid email address.");
  }
};

export const normalizeLogin = (raw: unknown): LoginInput => {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  return {
    email: typeof data.email === "string" ? data.email.trim().toLowerCase() : "",
    password: typeof data.password === "string" ? data.password : "",
  };
};

export const validateLogin = (data: unknown): AuthValidationResult => {
  const errors: string[] = [];
  const input = (data && typeof data === "object" ? data : {}) as Partial<LoginInput>;

  validateEmail(input.email, errors);

  if (typeof input.password !== "string" || input.password.length === 0) {
    errors.push("Password is required.");
  }

  return { valid: errors.length === 0, errors };
};

export const normalizeRegister = (raw: unknown): RegisterInput => {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  return {
    username: typeof data.username === "string" ? data.username.trim() : "",
    // Same email normalisation as login, so the case-insensitive lookup stays consistent.
    email: typeof data.email === "string" ? data.email.trim().toLowerCase() : "",
    // The password is never trimmed: leading/trailing spaces are part of it.
    password: typeof data.password === "string" ? data.password : "",
  };
};

export const validateRegistration = (data: unknown): AuthValidationResult => {
  const errors: string[] = [];
  const input = (data && typeof data === "object" ? data : {}) as Partial<RegisterInput>;

  if (typeof input.username !== "string" || !input.username.trim()) {
    errors.push("Username is required.");
  } else if (input.username.trim().length > MAX_USERNAME_LENGTH) {
    errors.push(`Username must be ${MAX_USERNAME_LENGTH} characters or fewer.`);
  }

  validateEmail(input.email, errors);

  // Only a minimum length: words, numbers, and symbols are all accepted.
  if (typeof input.password !== "string" || input.password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  return { valid: errors.length === 0, errors };
};
