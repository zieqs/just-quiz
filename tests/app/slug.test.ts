import { describe, expect, it } from "vitest";
import { getQuizPlayUrl, getQuizShortId, getQuizUrl, isQuizPathForSlug } from "~/utils/slug";
import type { Quiz } from "~~/shared/quiz";

const quiz = (id: string, title = "World Capitals Quiz"): Quiz => ({
  id,
  title,
  description: "",
  createdAt: 1,
  updatedAt: 1,
  questions: [],
});

describe("slug helpers", () => {
  it("takes the first id segment for UUID ids", () => {
    expect(getQuizShortId(quiz("2d98206c-cf4c-453a-8d7a-3e46b32f78ae"))).toBe("2d98206c");
  });

  it("takes the first id segment for seeded ids", () => {
    expect(getQuizShortId(quiz("seed-world-capitals"))).toBe("seed");
  });

  it("builds the overview URL with the short id", () => {
    expect(getQuizUrl(quiz("seed-world-capitals"))).toBe("/quiz/world-capitals-quiz-seed");
  });

  it("builds the play URL from the overview URL", () => {
    expect(getQuizPlayUrl(quiz("seed-world-capitals"))).toBe("/quiz/world-capitals-quiz-seed/play");
  });
});

describe("isQuizPathForSlug", () => {
  const slug = "world-capitals-quiz-seed";

  it("matches the overview path", () => {
    expect(isQuizPathForSlug(`/quiz/${slug}`, slug)).toBe(true);
  });

  it("matches the play path", () => {
    expect(isQuizPathForSlug(`/quiz/${slug}/play`, slug)).toBe(true);
  });

  it("ignores query strings and hashes", () => {
    expect(isQuizPathForSlug(`/quiz/${slug}/play?ref=share#top`, slug)).toBe(true);
  });

  it("does not match another quiz or a nested path", () => {
    expect(isQuizPathForSlug("/quiz/other-quiz-seed/play", slug)).toBe(false);
    expect(isQuizPathForSlug(`/quiz/${slug}/edit`, slug)).toBe(false);
  });
});
