import type { Organization } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getOrganizationById } from "@/features/organizations/db";
import type { Session, User } from "@/lib/auth/core";
import {
  homeRouteFor,
  isActiveOrg,
  isVerifiedOrImpersonating,
} from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";

/**
 * The React Server Component auth ladder: the *reaction surface* that maps a
 * failed authorization rule to a `redirect` or `notFound` for server-rendered
 * pages. Each helper resolves the session (and, where needed, the organization)
 * and keeps only its reaction — the rules themselves live in `auth/policy`.
 *
 * Every helper is `cache()`-wrapped so the layout, page, and header on a single
 * request share one session+org resolution (on top of `getCurrentSession`'s own
 * per-request cache).
 */

type AuthedContext = { user: User; session: Session };
type OrganizationContext = AuthedContext & { organization: Organization };

/**
 * Requires a logged-in, verified-or-impersonating user. Redirects to login when
 * there is no session, and to email verification when the email is unverified
 * (unless the session is an impersonation session).
 */
export const requireUser = cache(async (): Promise<AuthedContext> => {
  const authed = await getCurrentSession();

  if (!authed) {
    redirect("/auth/login");
  }

  if (!isVerifiedOrImpersonating(authed.user, authed.session)) {
    redirect("/auth/email-verification");
  }

  return authed;
});

/**
 * Requires the user to belong to an organization. Builds on `requireUser` and
 * loads the org, redirecting to login if it is absent. Does *not* require the
 * org to be active — use this for flows an org needs before approval.
 */
export const requireOrganization = cache(
  async (): Promise<OrganizationContext> => {
    const { user, session } = await requireUser();

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      redirect("/auth/login");
    }

    return { user, session, organization };
  },
);

/**
 * Additionally requires the organization to be active (approved). Redirects to
 * `redirectTo` (the dashboard home by default) when the org is not yet active.
 */
export const requireActiveOrganization = cache(
  async (redirectTo = "/dashboard"): Promise<OrganizationContext> => {
    const context = await requireOrganization();

    if (!isActiveOrg(context.organization)) {
      redirect(redirectTo);
    }

    return context;
  },
);

/**
 * Requires the user to be a sys admin. Builds on `requireUser` and calls
 * `notFound()` for non-admins, so admin routes stay hidden from regular users.
 */
export const requireSysAdmin = cache(async (): Promise<AuthedContext> => {
  const authed = await requireUser();

  if (!authed.user.isSysAdmin) {
    notFound();
  }

  return authed;
});

/**
 * The inverse of `requireUser`, for public auth pages (login, signup, password
 * reset, account activation): if there is already a session, redirect away — to
 * the pending 2FA step when one is outstanding, otherwise to the dashboard.
 */
export const redirectIfAuthenticated = cache(async (): Promise<void> => {
  const authed = await getCurrentSession();

  if (!authed) {
    return;
  }

  if (authed.user.twoFactorEnabled && !authed.session.twoFactorVerified) {
    redirect("/auth/login/2fa");
  }

  redirect(homeRouteFor(authed.user));
});
