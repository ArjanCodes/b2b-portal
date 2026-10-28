import type { Organization } from "@prisma/client";
import type { Session, User } from "@/lib/auth/core";

/**
 * The surface-agnostic authorization policy. This is the single place that
 * encodes *what* makes a request authorized; it owns the rules and the
 * user-facing copy. The three reaction surfaces — the safe-action client, the
 * hono `authMiddleware`, and the RSC `require*` ladder — depend on this module
 * and each keep only their own reaction (`throw` / `c.json` / `redirect`).
 *
 * It imports nothing from those surfaces, so the dependency only ever points
 * one way (surface → policy).
 *
 * The two predicates are deliberately kept separate because the surfaces do not
 * all enforce both: verified-or-impersonating is enforced by safe-action and
 * RSC but not by hono, while org-exists/active is enforced by all three.
 */

/**
 * Shown when a user's organization cannot be found. Duplicated as a string
 * literal across safe-action and the hono middleware before this was extracted.
 */
export const ORGANIZATION_NOT_FOUND_MESSAGE = "Organization not found";

/**
 * Shown when a user's organization exists but has not yet been approved. Was
 * hand-copied verbatim into both safe-action and the hono middleware.
 */
export const ORGANIZATION_NOT_ACTIVE_MESSAGE =
  "Your organization is not active yet. Please wait for your account to be approved to take this action.";

/**
 * Verified-or-impersonating rule: a user may act once they have verified their
 * email, or whenever the session is an impersonation session (a sys admin
 * acting as the user bypasses the verification gate — including the edge where
 * `impersonatedBy` equals the user's own id).
 */
export function isVerifiedOrImpersonating(
  user: User,
  session: Session,
): boolean {
  return user.emailVerified || Boolean(session.impersonatedBy);
}

/**
 * Org-active rule: the organization exists and has been approved. A missing
 * organization is treated as not active.
 */
export function isActiveOrg(organization: Organization | null): boolean {
  return organization?.status === "ACTIVE";
}

/**
 * Home route rule: sys admins land on the admin dashboard after login, every
 * other user lands on the customer dashboard.
 */
export function homeRouteFor(user: {
  isSysAdmin?: boolean | null;
}): "/admin" | "/dashboard" {
  return user.isSysAdmin ? "/admin" : "/dashboard";
}
