import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { validateBrowserSession } from "./auth/session";
import { impersonationCookie } from "./impersonation-cookie";
import { logger } from "./logger";

export class ActionError extends Error {}

export const actionClient = createSafeActionClient({
  handleServerError(e) {
    if (e instanceof ActionError) {
      logger.error(`ActionError: ${e.message}`);
      return e.message;
    }

    logger.error(`Server error: ${e.message}`);

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const authActionClient = actionClient.use(async ({ next }) => {
  const { user, session } = await validateBrowserSession();

  if (!user) {
    logger.error("User not found in session");
    throw new ActionError("Unauthorized");
  }

  if (!user.emailVerified) {
    logger.error(
      `User ${user.id} attempted to perform an action without verifying their email`,
    );
    throw new ActionError("Email not verified");
  }

  // Check if impersonation cookie exists
  const value = impersonationCookie.read();

  // We want to add to log the actions that the impersonating user is doing
  if (value && value.adminId !== user.id) {
    logger.warning(
      `This action was done by ${user.id} impersonating ${value.adminId}`,
    );
  }

  return next({
    ctx: { user, session },
  });
});

export const sysAdminActionClient = authActionClient.use(
  async ({ ctx, next }) => {
    const { user } = ctx;

    if (!user.isSysAdmin) {
      logger.error(
        `User ${user.id} attempted to perform a sys admin action without permission`,
      );

      throw new ActionError("Unauthorized");
    }

    return next({
      ctx,
    });
  },
);
