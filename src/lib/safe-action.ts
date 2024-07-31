import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { validateLuciaSession } from "./auth";

export class ActionError extends Error {}

export const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const authActionClient = actionClient.use(async ({ next }) => {
  const { user, session } = await validateLuciaSession();

  if (!user) {
    throw new ActionError("Unauthorized");
  }

  if (!user.emailVerified) {
    throw new ActionError("Email not verified");
  }

  return next({
    ctx: { user, session },
  });
});
