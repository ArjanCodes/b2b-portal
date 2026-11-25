import type { Organization } from "@prisma/client";
import { headers } from "next/headers";
import {
  createMiddleware,
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { getOrganizationById } from "@/features/organizations/db";
import type { Session, User } from "@/lib/auth/core";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";
import { toDomainError } from "@/lib/integrations/stripe-errors";
import { checkRateLimit, getClientIp } from "@/lib/middleware/rate-limit";
import {
  isActiveOrg,
  isOrganizationAdmin,
  isTwoFactorPending,
  isVerifiedOrImpersonating,
  ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
  ORGANIZATION_NOT_ACTIVE_MESSAGE,
  ORGANIZATION_NOT_FOUND_MESSAGE,
  TWO_FACTOR_REQUIRED_MESSAGE,
} from "./auth/policy";
import { getCurrentSession } from "./auth/session";

export class ActionError extends DomainError {}

const userFacingMessage = (e: Error) =>
  e instanceof DomainError ? e.message : DEFAULT_SERVER_ERROR_MESSAGE;

const actionClient = createSafeActionClient({
  handleServerError(e) {
    logger.error(e.message);

    return userFacingMessage(e);
  },
});

// next-safe-action turns a thrown error into `serverError` before control
// returns to any middleware, so a middleware cannot catch it. Sysadmin actions
// get their own base client whose handler surfaces Stripe's message instead.
const sysAdminBaseClient = createSafeActionClient({
  handleServerError(e) {
    logger.error(e.message);

    return userFacingMessage(toDomainError(e));
  },
});

// Only the unauthenticated auth flows are limited, so signed-in use is never
// throttled.
const AUTH_ACTION_LIMIT = 10;

export const publicActionClient = actionClient.use(async ({ next }) => {
  const ip = getClientIp((await headers()).get("x-forwarded-for"));

  if (ip && !checkRateLimit(`auth-action:${ip}`, AUTH_ACTION_LIMIT).success) {
    throw new ActionError("Too many requests. Please try again in a minute.");
  }

  return next();
});

export const sessionActionClient = actionClient;

const authenticate = createMiddleware().define(async ({ next }) => {
  const authed = await getCurrentSession();

  if (!authed) {
    logger.error("User not found in session");
    throw new ActionError("Unauthorized");
  }

  const { user, session } = authed;

  if (isTwoFactorPending(user, session)) {
    logger.error(
      `User ${user.id} attempted to perform an action without completing two-factor authentication`,
    );
    throw new ActionError(TWO_FACTOR_REQUIRED_MESSAGE);
  }

  if (!isVerifiedOrImpersonating(user, session)) {
    logger.error(
      `User ${user.id} attempted to perform an action without verifying their email`,
    );
    throw new ActionError("Email not verified");
  }

  if (session.impersonatedBy && session.impersonatedBy !== user.id) {
    logger.warning(
      `This action was done by ${session.impersonatedBy} impersonating ${user.id}`,
    );
  }

  return next({ ctx: { user, session } });
});

export const authActionClient = actionClient.use(authenticate);

export const organizationActionClient = authActionClient.use(
  async ({ ctx, next }) => {
    const organization = await getOrganizationById(ctx.user.organizationId);

    if (!organization) {
      logger.error(
        `Organization not found for user ${ctx.user.id} (organizationId: ${ctx.user.organizationId})`,
      );
      throw new ActionError(ORGANIZATION_NOT_FOUND_MESSAGE);
    }

    return next({ ctx: { ...ctx, organization } });
  },
);

type OrganizationContext = {
  user: User;
  session: Session;
  organization: Organization;
};

const requireActiveOrg = createMiddleware<{
  ctx: OrganizationContext;
}>().define(async ({ ctx, next }) => {
  if (!isActiveOrg(ctx.organization)) {
    logger.warning(
      `User ${ctx.user.id} attempted action with inactive organization ${ctx.organization.id}`,
    );
    throw new ActionError(ORGANIZATION_NOT_ACTIVE_MESSAGE);
  }

  return next({ ctx });
});

const requireOrganizationAdmin = createMiddleware<{
  ctx: OrganizationContext;
}>().define(async ({ ctx, next }) => {
  if (!isOrganizationAdmin(ctx.user)) {
    logger.warning(
      `User ${ctx.user.id} attempted an organization admin action without admin role`,
    );
    throw new ActionError(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
  }

  return next({ ctx });
});

export const activeOrganizationActionClient =
  organizationActionClient.use(requireActiveOrg);

export const organizationAdminActionClient = organizationActionClient.use(
  requireOrganizationAdmin,
);

export const activeOrganizationAdminActionClient =
  organizationAdminActionClient.use(requireActiveOrg);

export const sysAdminActionClient = sysAdminBaseClient
  .use(authenticate)
  .use(async ({ ctx, next }) => {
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
  });
