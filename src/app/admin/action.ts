"use server";

import { logger } from "@/lib/logger";
import { lucia } from "@/lib/lucia";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { ObjectId } from "bson";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { impersonationCookie } from "./impersonation-cookie";
import { endImpersonationSchema, impersonateUserSchema } from "./validation";

export const impersonateUser = sysAdminActionClient
  .schema(impersonateUserSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { userId } = parsedInput;
    logger.info(`Impersonating user ${userId} as sys admin ${ctx.user.id}`);

    // Create impersonation cookie
    impersonationCookie.create(ctx.user.id, userId);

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
    revalidatePath("/");

    redirect("/dashboard");
  });

export const endImpersonation = sysAdminActionClient
  .schema(endImpersonationSchema)
  .action(async ({ ctx }) => {
    const { user } = ctx;
    logger.info(
      `Ending impersonation for user ${user.id} at ${new Date().toISOString()}`,
    );

    // Clear impersonation cookie
    const impCookie = impersonationCookie.read();

    if (!impCookie) {
      throw new ActionError("Unauthorized");
    }

    impersonationCookie.clear();
    // Update auth session cookie
    console.log(impCookie.adminId);

    const session = await lucia.createSession(
      impCookie?.adminId,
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

    revalidatePath("/");

    redirect("/admin");
  });
