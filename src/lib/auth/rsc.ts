import type { Organization } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getOrganizationById } from "@/features/organizations/db";
import type { Session, User } from "@/lib/auth/core";
import {
  afterLoginRoute,
  isActiveOrg,
  isOrganizationAdmin,
  isTwoFactorPending,
  isVerifiedOrImpersonating,
  withReturnPath,
} from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";

type AuthedContext = { user: User; session: Session };
type OrganizationContext = AuthedContext & { organization: Organization };

export const requireUser = cache(async (): Promise<AuthedContext> => {
  const authed = await getCurrentSession();

  if (!authed) {
    redirect("/auth/login");
  }

  if (isTwoFactorPending(authed.user, authed.session)) {
    redirect("/auth/login/2fa");
  }

  if (!isVerifiedOrImpersonating(authed.user, authed.session)) {
    redirect("/auth/email-verification");
  }

  return authed;
});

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

export const requireActiveOrganization = cache(
  async (redirectTo = "/dashboard"): Promise<OrganizationContext> => {
    const context = await requireOrganization();

    if (!isActiveOrg(context.organization)) {
      redirect(redirectTo);
    }

    return context;
  },
);

export const requireOrganizationAdmin = cache(
  async (redirectTo = "/dashboard"): Promise<OrganizationContext> => {
    const context = await requireOrganization();

    if (!isOrganizationAdmin(context.user)) {
      redirect(redirectTo);
    }

    return context;
  },
);

export const requireSysAdmin = cache(async (): Promise<AuthedContext> => {
  const authed = await requireUser();

  if (!authed.user.isSysAdmin) {
    notFound();
  }

  return authed;
});

export const redirectIfAuthenticated = cache(
  async (next?: string): Promise<void> => {
    const authed = await getCurrentSession();

    if (!authed) {
      return;
    }

    if (isTwoFactorPending(authed.user, authed.session)) {
      redirect(withReturnPath("/auth/login/2fa", next));
    }

    redirect(afterLoginRoute(authed.user, next));
  },
);
