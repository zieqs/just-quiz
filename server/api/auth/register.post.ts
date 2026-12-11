import { getAuthService } from "../../utils/authService";
import { setSessionCookie } from "../../utils/auth";

export default defineEventHandler(async (event) => {
  const result = await getAuthService().register(await readBody(event));

  if (!result.ok) {
    setResponseStatus(event, result.status);
    return { errors: result.errors };
  }

  // A registration creates the account and logs the visitor in, like login does.
  setSessionCookie(event, result.value.token, result.value.expiresAt);
  setResponseStatus(event, 201);
  return { user: result.value.user };
});
