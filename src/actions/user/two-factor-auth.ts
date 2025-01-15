"use server";

import { createTwoFactorCode, verifyTwoFactorCode } from "@/lib/auth/2fa";
import { validateBrowserSession } from "@/lib/auth/session";
import { updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { twoFactorVerifySchema } from "@/validations/user/two-factor-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const twoFactorEnableAction = authActionClient.action(async () => {
  const { user, session } = await validateBrowserSession();
  if (!session || !user || user?.twoFactorEnabled) {
    throw new ActionError("You already have two factor authentication enabled");
  }

  await createTwoFactorCode(user);

  return redirect("/dashboard/profile/2fa");
});

export const twoFactorDisableAction = authActionClient.action(async () => {
  const { user, session } = await validateBrowserSession();
  if (!session || !user || !user.twoFactorEnabled) {
    throw new ActionError("You do not have two factor authentication enabled");
  }

  await updateUserById(user.id, {
    twoFactorEnabled: false,
    twoFactorSecret: null,
  });

  revalidatePath("/dashboard/profile");
});

export const twoFactorVerifyAction = authActionClient
  .schema(twoFactorVerifySchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateBrowserSession();

    if (!session || !user || user.twoFactorEnabled) {
      throw new ActionError("Two factor authentication already enabled");
    }

    const verified = await verifyTwoFactorCode(user, code);

    if (!verified) {
      throw new ActionError("Invalid code");
    }

    await updateUserById(user.id, {
      twoFactorEnabled: true,
    });

    revalidatePath("/dashboard/profile");
  });
