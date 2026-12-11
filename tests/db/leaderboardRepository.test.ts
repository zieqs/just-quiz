import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "~~/server/utils/db";
import { runMigrations } from "~~/server/utils/migrations";
import { createAuthRepository } from "~~/server/utils/authRepository";
import { createQuizRepository } from "~~/server/utils/quizRepository";
import {
  createLeaderboardRepository,
  type LeaderboardRepository,
} from "~~/server/utils/leaderboardRepository";

let db: ReturnType<typeof openDatabase>;
let repo: LeaderboardRepository;
let quizId: string;
let aliceId: string;
let bobId: string;

beforeEach(() => {
  db = openDatabase(":memory:");
  runMigrations(db);

  const authRepo = createAuthRepository(db);
  const quizRepo = createQuizRepository(db);
  repo = createLeaderboardRepository(db);

  const quiz = quizRepo.create({
    title: "Geography Quiz",
    description: "",
    questions: [
      { type: "single", text: "Q1", explanation: "", choices: ["A", "B"], correctIndices: [0], acceptedAnswers: [] },
      { type: "single", text: "Q2", explanation: "", choices: ["A", "B"], correctIndices: [0], acceptedAnswers: [] },
      { type: "single", text: "Q3", explanation: "", choices: ["A", "B"], correctIndices: [0], acceptedAnswers: [] },
      { type: "single", text: "Q4", explanation: "", choices: ["A", "B"], correctIndices: [0], acceptedAnswers: [] },
      { type: "single", text: "Q5", explanation: "", choices: ["A", "B"], correctIndices: [0], acceptedAnswers: [] },
    ],
  });
  quizId = quiz.id;

  aliceId = authRepo.createUser({
    email: "alice@example.com",
    username: "alice",
    passwordHash: "hash",
  }).id;
  bobId = authRepo.createUser({
    email: "bob@example.com",
    username: "bob",
    passwordHash: "hash",
  }).id;
});

afterEach(() => {
  db.close();
});

describe("leaderboardRepository", () => {
  it("returns question count for existing quiz and null for missing quiz", () => {
    expect(repo.getQuizQuestionCount(quizId)).toBe(5);
    expect(repo.getQuizQuestionCount("missing-quiz")).toBeNull();
  });

  it("updates on higher score or same score with faster time", () => {
    const first = repo.upsertBestScore({
      quizId,
      userId: aliceId,
      score: 3,
      totalQuestions: 5,
      durationMs: 20000,
      now: 1000,
    });
    expect(first.isNewBest).toBe(true);
    expect(first.entry.score).toBe(3);

    const lower = repo.upsertBestScore({
      quizId,
      userId: aliceId,
      score: 2,
      totalQuestions: 5,
      durationMs: 5000,
      now: 2000,
    });
    expect(lower.isNewBest).toBe(false);
    expect(lower.entry.score).toBe(3);
    expect(lower.entry.durationMs).toBe(20000);

    const slowerTie = repo.upsertBestScore({
      quizId,
      userId: aliceId,
      score: 3,
      totalQuestions: 5,
      durationMs: 25000,
      now: 2500,
    });
    expect(slowerTie.isNewBest).toBe(false);
    expect(slowerTie.entry.durationMs).toBe(20000);

    const fasterTie = repo.upsertBestScore({
      quizId,
      userId: aliceId,
      score: 3,
      totalQuestions: 5,
      durationMs: 12000,
      now: 3000,
    });
    expect(fasterTie.isNewBest).toBe(true);
    expect(fasterTie.entry.durationMs).toBe(12000);

    const higher = repo.upsertBestScore({
      quizId,
      userId: aliceId,
      score: 5,
      totalQuestions: 5,
      durationMs: 30000,
      now: 4000,
    });
    expect(higher.isNewBest).toBe(true);
    expect(higher.entry.score).toBe(5);
    expect(higher.entry.durationMs).toBe(30000);
  });

  it("ranks by highest score first, then fastest duration", () => {
    repo.upsertBestScore({ quizId, userId: aliceId, score: 4, totalQuestions: 5, durationMs: 25000, now: 1000 });
    repo.upsertBestScore({ quizId, userId: bobId, score: 4, totalQuestions: 5, durationMs: 15000, now: 2000 });

    const top = repo.getTopByQuiz(quizId);
    expect(top.map((e) => e.username)).toEqual(["bob", "alice"]);

    repo.upsertBestScore({ quizId, userId: aliceId, score: 5, totalQuestions: 5, durationMs: 40000, now: 3000 });
    const updatedTop = repo.getTopByQuiz(quizId);
    expect(updatedTop.map((e) => e.username)).toEqual(["alice", "bob"]);
  });

  it("cascades deletion when quiz is deleted", () => {
    repo.upsertBestScore({ quizId, userId: aliceId, score: 4, totalQuestions: 5, durationMs: 10000, now: 1000 });
    db.prepare("DELETE FROM quizzes WHERE id = ?").run(quizId);

    const row = db.prepare("SELECT COUNT(*) AS n FROM leaderboard_entries").get() as { n: number };
    expect(row.n).toBe(0);
  });
});
