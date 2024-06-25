"use server";

import { createTwoFactorCode, validateSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  DEFAULT_SERVER_ERROR_MESSAGE,
  createSafeActionClient,
} from "next-safe-action";
import { redirect } from "next/navigation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const twoFactorEnableAction = actionClient.action(async () => {
  const { user, session } = await validateSession();
  if (!session || !user || user.twoFactorEnabled) {
    return {
      error: "You already have two factor authentication enabled",
    };
  }

  await createTwoFactorCode(user);

  return redirect("/dashboard/settings/2fa");
});

export const twoFactorDisableAction = actionClient.action(async () => {
  const { user, session } = await validateSession();
  if (!session || !user || !user.twoFactorEnabled || !user.twoFactorVerified) {
    return {
      error: "You do not have two factor authentication enabled",
    };
  }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      twoFactorVerified: false,
      twoFactorEnabled: false,
      twoFactorSecret: null,
    },
  });
});
