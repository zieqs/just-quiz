import type { LeaderboardEntry } from "~~/shared/leaderboard";
import { validateScoreInput } from "~~/shared/leaderboard";
import { getDb } from "./db";
import {
  createLeaderboardRepository,
  type LeaderboardRepository,
  type StoredLeaderboardEntry,
} from "./leaderboardRepository";

export type LeaderboardResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[]; status: number };

export interface LeaderboardService {
  getLeaderboard(quizId: string, limit?: number): LeaderboardResult<{ entries: LeaderboardEntry[] }>;
  submitScore(
    quizId: string,
    userId: string,
    raw: unknown
  ): LeaderboardResult<{ isNewBest: boolean; entries: LeaderboardEntry[] }>;
}

const toRankedEntries = (rows: StoredLeaderboardEntry[]): LeaderboardEntry[] =>
  rows.map((row, index) => ({
    rank: index + 1,
    userId: row.userId,
    username: row.username,
    score: row.score,
    totalQuestions: row.totalQuestions,
    percentage: Math.round((row.score / row.totalQuestions) * 100),
    durationMs: row.durationMs,
    updatedAt: row.updatedAt,
  }));

export const createLeaderboardService = (
  repo: LeaderboardRepository
): LeaderboardService => {
  const getLeaderboard = (
    quizId: string,
    limit = 10
  ): LeaderboardResult<{ entries: LeaderboardEntry[] }> => {
    const questionCount = repo.getQuizQuestionCount(quizId);
    if (questionCount === null) {
      return { ok: false, errors: ["Quiz not found."], status: 404 };
    }

    const entries = toRankedEntries(repo.getTopByQuiz(quizId, limit));
    return { ok: true, value: { entries } };
  };

  const submitScore = (
    quizId: string,
    userId: string,
    raw: unknown
  ): LeaderboardResult<{ isNewBest: boolean; entries: LeaderboardEntry[] }> => {
    const totalQuestions = repo.getQuizQuestionCount(quizId);
    if (totalQuestions === null) {
      return { ok: false, errors: ["Quiz not found."], status: 404 };
    }

    if (totalQuestions <= 0) {
      return { ok: false, errors: ["Quiz has no questions."], status: 400 };
    }

    const validation = validateScoreInput(raw, totalQuestions);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors, status: 400 };
    }

    const { score, durationMs } = raw as { score: number; durationMs: number };
    const { isNewBest } = repo.upsertBestScore({
      quizId,
      userId,
      score,
      totalQuestions,
      durationMs,
    });

    const entries = toRankedEntries(repo.getTopByQuiz(quizId));
    return { ok: true, value: { isNewBest, entries } };
  };

  return {
    getLeaderboard,
    submitScore,
  };
};

let cachedService: LeaderboardService | null = null;
let cachedDb: ReturnType<typeof getDb> | null = null;

export const getLeaderboardService = (): LeaderboardService => {
  const db = getDb();
  if (!cachedService || cachedDb !== db) {
    cachedDb = db;
    cachedService = createLeaderboardService(createLeaderboardRepository(db));
  }
  return cachedService;
};
