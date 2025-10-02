import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { validateBrowserSession } from "./auth/session";
import { logger } from "./logger";

export class ActionError extends Error {}

export const actionClient = createSafeActionClient({
  handleServerError(e) {
    if (e instanceof ActionError) {
      logger.error(e.message);
      return e.message;
    }

    logger.error(e.message);

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

/**
 * Middleware that validates the user is authenticated and email verified
 * Use this for actions that require a logged-in user
 * */
export const authActionClient = actionClient.use(async ({ next }) => {
  const { user, session, organization } = await validateBrowserSession();

  if (!user) {
    logger.error("User not found in session");
    throw new ActionError("Unauthorized");
  }

  if (!user.emailVerified && !session.impersonatedBy) {
    logger.error(
      `User ${user.id} attempted to perform an action without verifying their email`,
    );
    throw new ActionError("Email not verified");
  }

  // We want to add to log the actions that the impersonating user is doing
  if (session.impersonatedBy && session.impersonatedBy !== user.id) {
    logger.warning(
      `This action was done by ${session.impersonatedBy} impersonating ${user.id}`,
    );
  }

  return next({
    ctx: { user, session, organization },
  });
});

/**
 * Middleware that validates the organization is active
 * Use this for actions that require an active organization
 */
export const activeOrganizationActionClient = authActionClient.use(
  async ({ ctx, next }) => {
    const { user, organization } = ctx;

    if (!organization) {
      logger.error(
        `Organization not found for user ${user.id} (organizationId: ${user.organizationId})`,
      );
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      logger.warning(
        `User ${user.id} attempted action with inactive organization ${organization.id}`,
      );
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    return next({
      ctx,
    });
  },
);

/** * Middleware that validates the user is a sys admin
 * Use this for actions that require sys admin privileges
 */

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
