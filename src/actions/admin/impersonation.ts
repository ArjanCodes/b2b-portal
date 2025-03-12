"use server";

import { auth } from "@/lib/authenticator";
import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { getUserById } from "@/lib/crud/users";
import { impersonationCookie } from "@/lib/impersonation-cookie";
import { logger } from "@/lib/logger";
import {
  ActionError,
  authActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";
import { impersonateUserSchema } from "@/validations/admin/impersonation";
import { ObjectId } from "bson";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * This action allows a sys admin to impersonate a user. It creates an impersonation cookie and replaces the auth session cookie.
 */

export const impersonateUser = sysAdminActionClient
  .schema(impersonateUserSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { userId } = parsedInput;
    logger.info(`Impersonating user ${userId} as sys admin ${ctx.user.id}`);

    const user = await getUserById(userId);

    if (!user) {
      logger.error(`User ${userId} not found`);
      throw new ActionError("User not found");
    }

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      logger.error(`Organization ${user.organizationId} not found`);
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      await updateOrganizationById(organization.id, { active: true });
      logger.info(`Organization ${organization.id} reactivated`);
    }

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
    const session = await auth.createSession(
      userId,
      { impersonatedBy: ctx.user.id },
      {
        sessionId: new ObjectId().toString(),
      },
    );
    const sessionCookie = auth.createSessionCookie(session.id);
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
  await auth.invalidateSession(session.id);
  const sessionCookie = auth.createBlankSessionCookie();

  logger.info(`Session cookie cleared for user ${user.id}`);

  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );

  return redirect("/auth/login");
});
