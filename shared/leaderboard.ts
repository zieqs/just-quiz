// shared/leaderboard.ts
// Leaderboard types and score validation shared by the Vue app and Nitro server.

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  updatedAt: number;
}

export interface SubmitScoreInput {
  score: number;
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

  if (typeof score !== "number" || !Number.isInteger(score)) {
    errors.push("Score must be an integer.");
  } else if (score < 0 || score > totalQuestions) {
    errors.push(`Score must be between 0 and ${totalQuestions}.`);
  }

  return { valid: errors.length === 0, errors };
};
