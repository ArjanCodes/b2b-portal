import type { Organization } from "@prisma/client";
import type { Session, User } from "@/lib/auth/core";

export const ORGANIZATION_NOT_FOUND_MESSAGE = "Organization not found";

export const ORGANIZATION_NOT_ACTIVE_MESSAGE =
  "Your organization is not active yet. Please wait for your account to be approved to take this action.";

export const TWO_FACTOR_REQUIRED_MESSAGE = "Two-factor authentication required";

export const ORGANIZATION_ADMIN_REQUIRED_MESSAGE =
  "Only organization admins can perform this action.";

export function isOrganizationAdmin(user: Pick<User, "role">): boolean {
  return user.role === "ADMIN";
}

export function isTwoFactorPending(
  user: Pick<User, "twoFactorEnabled">,
  session: Pick<Session, "twoFactorVerified" | "impersonatedBy">,
): boolean {
  return (
    Boolean(user.twoFactorEnabled) &&
    !session.twoFactorVerified &&
    !session.impersonatedBy
  );
}

export function isVerifiedOrImpersonating(
  user: User,
  session: Session,
): boolean {
  return user.emailVerified || Boolean(session.impersonatedBy);
}

export function isActiveOrg(organization: Organization | null): boolean {
  return organization?.status === "ACTIVE";
}

export function homeRouteFor(user: {
  isSysAdmin?: boolean | null;
}): "/admin" | "/dashboard" {
  return user.isSysAdmin ? "/admin" : "/dashboard";
}
