-- 003_leaderboard.sql — per-quiz best-score leaderboard for logged-in users.

CREATE TABLE leaderboard_entries (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id         TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score           INTEGER NOT NULL CHECK (score >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  UNIQUE(quiz_id, user_id)
);

CREATE INDEX idx_leaderboard_quiz_rank
  ON leaderboard_entries(quiz_id, score DESC, updated_at ASC);
