// shared/leaderboard.ts
// Leaderboard types, score validation, and duration formatting shared by the Vue app and Nitro server.

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  durationMs: number;
  updatedAt: number;
}

export interface SubmitScoreInput {
  score: number;
  durationMs: number;
}

export interface LeaderboardValidationResult {
  valid: boolean;
  errors: string[];
}

export const validateScoreInput = (
  raw: unknown,
  totalQuestions: number
): LeaderboardValidationResult => {
  const errors: string[] = [];
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const score = data.score;
  const durationMs = data.durationMs;

  if (typeof score !== "number" || !Number.isInteger(score)) {
    errors.push("Score must be an integer.");
  } else if (score < 0 || score > totalQuestions) {
    errors.push(`Score must be between 0 and ${totalQuestions}.`);
  }

  if (typeof durationMs !== "number" || !Number.isInteger(durationMs) || durationMs < 0) {
    errors.push("Duration must be a non-negative integer in milliseconds.");
  }

  return { valid: errors.length === 0, errors };
};

/** Format milliseconds as a compact duration like "12.4s" or "1m 05s". */
export const formatDuration = (durationMs: number): string => {
  const safeMs = Math.max(0, Math.round(durationMs));
  const totalSeconds = safeMs / 1000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(1)}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
};
