"use server";

import {
  createOrganization,
  deleteOrganization,
  getOrganizationById,
  searchOrganizations,
} from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { lucia } from "@/lib/lucia";
import {
  ActionError,
  authActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";
import { ObjectId } from "bson";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { alphabet, generateRandomString } from "oslo/crypto";
import { impersonationCookie } from "../../../lib/impersonation";
import {
  addOrganizationSchema,
  deleteOrganizationSchema,
  impersonateUserSchema,
} from "./validation";

/**
 * This action allows a sys admin to impersonate a user. It creates an impersonation cookie and replaces the auth session cookie.
 */

export const impersonateUser = sysAdminActionClient
  .schema(impersonateUserSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { userId } = parsedInput;
    logger.info(`Impersonating user ${userId} as sys admin ${ctx.user.id}`);

    // Create impersonation cookie
    impersonationCookie.create({
      adminId: ctx.user.id,
      targetUserId: userId,
      options: {
        expires: ctx.session.expiresAt,
      },
    });

    logger.info(`Impersonation cookie created for user ${userId}`);

    // Update auth session cookie
    const session = await lucia.createSession(
      userId,
      {},
      {
        sessionId: new ObjectId().toString(),
      },
    );
    const sessionCookie = lucia.createSessionCookie(session.id);
    cookies().set(
      sessionCookie.name,
      sessionCookie.value,
      sessionCookie.attributes,
    );

    logger.info(`Session cookie updated for user ${userId}`);

    revalidatePath("/");

    redirect("/dashboard");
  });

/**
This allows to end the impersonation of a user. It clears the impersonation cookie and logs the user out for security purposes.
*/
export const endImpersonation = authActionClient.action(async ({ ctx }) => {
  const { user, session } = ctx;

  if (!user || !session) {
    logger.error("User or session not found");
    throw new ActionError("Unauthorized");
  }

  logger.info(
    `Ending impersonation for user ${user.id} at ${new Date().toISOString()}`,
  );

  impersonationCookie.clear();
  await lucia.invalidateSession(session.id);
  const sessionCookie = lucia.createBlankSessionCookie();

  logger.info(`Session cookie cleared for user ${user.id}`);

  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );

  return redirect("/auth/login");
});

/**
 * This action allows a sys admin to create a new organization.
 */

export const createOrganizationAction = sysAdminActionClient
  .schema(addOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { name, stripeCustomerId } = parsedInput;

    const existingOrganizations = await searchOrganizations({
      where: {
        stripeCustomerId,
      },
    });

    if (existingOrganizations.length > 0) {
      throw new ActionError(
        "There is already an organization for this Stripe customer ID",
      );
    }

    const organization = await createOrganization({
      name,
      appId: generateRandomString(32, alphabet("a-z", "A-Z", "0-9")),
      stripeCustomerId,
    });

    logger.info("Organization created", {
      organizationId: organization.id,
      organizationName: organization.name,
    });

    revalidatePath("/dashboard/admin/");

    return {
      organization,
    };
  });

export const deleteOrganizationAction = sysAdminActionClient
  .schema(deleteOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId } = parsedInput;

    const existingOrganization = await getOrganizationById(organizationId);

    if (!existingOrganization) {
      throw new ActionError("Organization not found");
    }

    const users = await searchUsers({
      organizationId,
    });

    if (users.length > 0) {
      throw new ActionError(
        "Cannot delete organization with users. Please delete users first.",
      );
    }

    logger.info("Deleting organization", {
      organizationId,
    });

    const deletedOrganization = await deleteOrganization(organizationId);

    logger.info("Organization deleted", {
      organizationId,
    });

    revalidatePath("/dashboard/admin/");

    return {
      organization: deletedOrganization,
    };
  });
