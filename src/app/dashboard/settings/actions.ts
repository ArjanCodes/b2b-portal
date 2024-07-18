"use server";

import { createTwoFactorCode, validateSession } from "@/lib/auth";
import { updateUserById } from "@/lib/crud/users";
import { actionClient } from "@/lib/safe-action";
import { redirect } from "next/navigation";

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
  if (!session || !user || !user.twoFactorEnabled) {
    return {
      error: "You do not have two factor authentication enabled",
    };
  }

  await updateUserById(user.id, {
    twoFactorEnabled: false,
    twoFactorSecret: null,
  });
});
