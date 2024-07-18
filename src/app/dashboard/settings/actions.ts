"use server";

import { createTwoFactorCode, validateSession } from "@/lib/auth";
import { updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { updateUserSchema } from "./validation";

export const twoFactorEnableAction = authActionClient.action(async () => {
  const { user, session } = await validateSession();
  if (!session || !user || user?.twoFactorEnabled) {
    throw new ActionError("You already have two factor authentication enabled");
  }

  await createTwoFactorCode(user);

  return redirect("/dashboard/settings/2fa");
});

export const twoFactorDisableAction = authActionClient.action(async () => {
  const { user, session } = await validateSession();
  if (!session || !user || !user.twoFactorEnabled) {
    throw new ActionError("You do not have two factor authentication enabled");
  }

  await updateUserById(user.id, {
    twoFactorEnabled: false,
    twoFactorSecret: null,
  });

  revalidatePath("/dashboard/settings");
});

export const updateUserAction = authActionClient
  .schema(updateUserSchema)
  .action(async ({ parsedInput: { name, email } }) => {
    const { user, session } = await validateSession();
    if (!session || !user) {
      throw new ActionError("Unauthorized");
    }

    const updatedUser = await updateUserById(user.id, {
      name,
      email,
    });

    revalidatePath("/");

    return {
      updatedUser,
    };
  });
