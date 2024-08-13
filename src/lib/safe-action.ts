import { impersonationCookie } from "@/app/admin/impersonation-cookie";
import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { validateLuciaSession } from "./auth";
import { getUserById } from "./crud/users";
import { logger } from "./logger";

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

    // Get impersonation cookie if it exists
    const value = impersonationCookie.read();

    if (value) {
      const impersonatingUser = await getUserById(value.adminId);

      if (!impersonatingUser) {
        throw new ActionError("Unauthorized");
      }
    } else if (!user.isSysAdmin) {
      throw new ActionError("Unauthorized");
    }

    return next({
      ctx,
    });
  },
);
