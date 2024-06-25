"use server";

import { validateSession, verifyTwoFactorCode } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  DEFAULT_SERVER_ERROR_MESSAGE,
  createSafeActionClient,
} from "next-safe-action";
import { redirect } from "next/navigation";
import { verifyTotpSchema } from "./validation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const verifyTotpAction = actionClient
  .schema(verifyTotpSchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateSession();

    if (
      !session ||
      !user ||
      !user.twoFactorEnabled ||
      session.twoFactorVerified
    ) {
      throw new ActionError("Unauthorized");
    }

    const verified = await verifyTwoFactorCode(user, code);

    if (!verified) {
      return {
        error: "Invalid verification code",
      };
    }

    await prisma.session.update({
      where: { id: session.id },
      data: { twoFactorVerified: true },
    });

    redirect("/dashboard");
  });
