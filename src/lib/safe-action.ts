import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { validateSession } from "./auth";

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
  const { user } = await validateSession();

  if (!user) {
    throw new ActionError("Unauthorized");
  }

  return next({
    ctx: { userId: user.id, organizationId: user.organizationId },
  });
});
