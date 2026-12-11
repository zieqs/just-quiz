import type { DatabaseSync } from "node:sqlite";

export interface StoredLeaderboardEntry {
  userId: string;
  username: string;
  score: number;
  totalQuestions: number;
  createdAt: number;
  updatedAt: number;
}

export interface UpsertScoreResult {
  isNewBest: boolean;
  entry: StoredLeaderboardEntry;
}

export interface LeaderboardRepository {
  getQuizQuestionCount(quizId: string): number | null;
  getTopByQuiz(quizId: string, limit?: number): StoredLeaderboardEntry[];
  upsertBestScore(input: {
    quizId: string;
    userId: string;
    score: number;
    totalQuestions: number;
    now?: number;
  }): UpsertScoreResult;
}

type LeaderboardRow = {
  user_id: string;
  username: string;
  score: number;
  total_questions: number;
  created_at: number;
  updated_at: number;
};

const toStoredEntry = (row: LeaderboardRow): StoredLeaderboardEntry => ({
  userId: row.user_id,
  username: row.username,
  score: row.score,
  totalQuestions: row.total_questions,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const createLeaderboardRepository = (db: DatabaseSync): LeaderboardRepository => {
  const getQuizQuestionCount = (quizId: string): number | null => {
    const quiz = db.prepare("SELECT id FROM quizzes WHERE id = ?").get(quizId) as
      | { id: string }
      | undefined;
    if (!quiz) return null;

    const row = db
      .prepare("SELECT COUNT(*) AS count FROM questions WHERE quiz_id = ?")
      .get(quizId) as { count: number };
    return Number(row.count);
  };

  const getEntryByQuizAndUser = (
    quizId: string,
    userId: string
  ): StoredLeaderboardEntry | null => {
    const row = db
      .prepare(
        `SELECT l.user_id, u.username, l.score, l.total_questions, l.created_at, l.updated_at
         FROM leaderboard_entries l
         JOIN users u ON u.id = l.user_id
         WHERE l.quiz_id = ? AND l.user_id = ?`
      )
      .get(quizId, userId) as LeaderboardRow | undefined;
    return row ? toStoredEntry(row) : null;
  };

  const getTopByQuiz = (quizId: string, limit = 10): StoredLeaderboardEntry[] => {
    const rows = db
      .prepare(
        `SELECT l.user_id, u.username, l.score, l.total_questions, l.created_at, l.updated_at
         FROM leaderboard_entries l
         JOIN users u ON u.id = l.user_id
         WHERE l.quiz_id = ?
         ORDER BY (CAST(l.score AS REAL) / l.total_questions) DESC, l.score DESC, l.updated_at ASC
         LIMIT ?`
      )
      .all(quizId, limit) as LeaderboardRow[];
    return rows.map(toStoredEntry);
  };

  const upsertBestScore = (input: {
    quizId: string;
    userId: string;
    score: number;
    totalQuestions: number;
    now?: number;
  }): UpsertScoreResult => {
    const timestamp = input.now ?? Date.now();
    const existing = getEntryByQuizAndUser(input.quizId, input.userId);

    if (!existing) {
      db.prepare(
        `INSERT INTO leaderboard_entries (quiz_id, user_id, score, total_questions, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        input.quizId,
        input.userId,
        input.score,
        input.totalQuestions,
        timestamp,
        timestamp
      );

      return {
        isNewBest: true,
        entry: getEntryByQuizAndUser(input.quizId, input.userId)!,
      };
    }

    if (input.score > existing.score) {
      db.prepare(
        `UPDATE leaderboard_entries
         SET score = ?, total_questions = ?, updated_at = ?
         WHERE quiz_id = ? AND user_id = ?`
      ).run(input.score, input.totalQuestions, timestamp, input.quizId, input.userId);

      return {
        isNewBest: true,
        entry: getEntryByQuizAndUser(input.quizId, input.userId)!,
      };
    }

    return {
      isNewBest: false,
      entry: existing,
    };
  };

  return {
    getQuizQuestionCount,
    getTopByQuiz,
    upsertBestScore,
  };
};
