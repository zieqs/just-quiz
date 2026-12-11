import { requireUser } from "../../../utils/auth";
import { getLeaderboardService } from "../../../utils/leaderboardService";

export default defineEventHandler(async (event) => {
  const user = requireUser(event);
  const quizId = getRouterParam(event, "id");
  if (!quizId) {
    setResponseStatus(event, 404);
    return { errors: ["Quiz not found."] };
  }

  const body = await readBody(event);
  const result = getLeaderboardService().submitScore(quizId, user.id, body);

  if (!result.ok) {
    setResponseStatus(event, result.status);
    return { errors: result.errors };
  }

  return result.value;
});
