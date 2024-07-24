"use server";

import {
    createTwoFactorCode,
    validateLuciaSession
} from "@/lib/auth";
import { updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";


export const twoFactorEnableAction = authActionClient.action(async () => {
  const { user, session } = await validateLuciaSession();
  if (!session || !user || user?.twoFactorEnabled) {
    throw new ActionError("You already have two factor authentication enabled");
  }

  await createTwoFactorCode(user);

  return redirect("/dashboard/settings/2fa");
});

export const twoFactorDisableAction = authActionClient.action(async () => {
  const { user, session } = await validateLuciaSession();
  if (!session || !user || !user.twoFactorEnabled) {
    throw new ActionError("You do not have two factor authentication enabled");
  }

  await updateUserById(user.id, {
    twoFactorEnabled: false,
    twoFactorSecret: null,
  });

  revalidatePath("/dashboard/settings");
});

