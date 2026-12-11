import { getLeaderboardService } from "../../../utils/leaderboardService";

export default defineEventHandler((event) => {
  const quizId = getRouterParam(event, "id");
  if (!quizId) {
    setResponseStatus(event, 404);
    return { errors: ["Quiz not found."] };
  }

  const result = getLeaderboardService().getLeaderboard(quizId);
  if (!result.ok) {
    setResponseStatus(event, result.status);
    return { errors: result.errors };
  }

  return result.value;
});
