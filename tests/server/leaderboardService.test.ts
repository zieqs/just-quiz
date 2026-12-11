import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "~~/server/utils/db";
import { runMigrations } from "~~/server/utils/migrations";
import { createAuthRepository } from "~~/server/utils/authRepository";
import { createQuizRepository } from "~~/server/utils/quizRepository";
import { createLeaderboardRepository } from "~~/server/utils/leaderboardRepository";
import {
  createLeaderboardService,
  type LeaderboardService,
} from "~~/server/utils/leaderboardService";

let db: ReturnType<typeof openDatabase>;
let service: LeaderboardService;
let quizId: string;
let userId: string;

beforeEach(() => {
  db = openDatabase(":memory:");
  runMigrations(db);

  const authRepo = createAuthRepository(db);
  const quizRepo = createQuizRepository(db);
  service = createLeaderboardService(createLeaderboardRepository(db));

  quizId = quizRepo.create({
    title: "Science Quiz",
    description: "",
    questions: [
      { type: "true_false", text: "Q1", explanation: "", choices: ["True", "False"], correctIndices: [0], acceptedAnswers: [] },
      { type: "true_false", text: "Q2", explanation: "", choices: ["True", "False"], correctIndices: [1], acceptedAnswers: [] },
      { type: "true_false", text: "Q3", explanation: "", choices: ["True", "False"], correctIndices: [0], acceptedAnswers: [] },
      { type: "true_false", text: "Q4", explanation: "", choices: ["True", "False"], correctIndices: [1], acceptedAnswers: [] },
    ],
  }).id;

  userId = authRepo.createUser({
    email: "student@example.com",
    username: "student1",
    passwordHash: "hash",
  }).id;
});

afterEach(() => {
  db.close();
});

describe("leaderboardService", () => {
  it("returns 404 for unknown quiz", () => {
    const getRes = service.getLeaderboard("does-not-exist");
    expect(getRes.ok).toBe(false);
    if (!getRes.ok) expect(getRes.status).toBe(404);

    const postRes = service.submitScore("does-not-exist", userId, { score: 2, durationMs: 5000 });
    expect(postRes.ok).toBe(false);
    if (!postRes.ok) expect(postRes.status).toBe(404);
  });

  it("rejects invalid scores or durations with 400", () => {
    for (const bad of [
      { score: -1, durationMs: 5000 },
      { score: 5, durationMs: 5000 },
      { score: 2.5, durationMs: 5000 },
      { score: "2", durationMs: 5000 },
      { score: 2, durationMs: -1 },
      { score: 2, durationMs: 12.5 },
      { score: 2 },
      {},
    ]) {
      const res = service.submitScore(quizId, userId, bad);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(400);
    }
  });

  it("saves valid score and duration and returns ranked entries", () => {
    const submitRes = service.submitScore(quizId, userId, { score: 3, durationMs: 14500 });
    expect(submitRes.ok).toBe(true);
    if (submitRes.ok) {
      expect(submitRes.value.isNewBest).toBe(true);
      expect(submitRes.value.entries).toHaveLength(1);
      expect(submitRes.value.entries[0]).toMatchObject({
        rank: 1,
        username: "student1",
        score: 3,
        totalQuestions: 4,
        percentage: 75,
        durationMs: 14500,
      });
    }

    const readRes = service.getLeaderboard(quizId);
    expect(readRes.ok).toBe(true);
    if (readRes.ok) {
      expect(readRes.value.entries).toHaveLength(1);
    }
  });
});
