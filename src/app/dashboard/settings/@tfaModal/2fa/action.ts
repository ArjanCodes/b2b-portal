"use server";

import { validateLuciaSession, verifyTwoFactorCode } from "@/lib/auth";
import { updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { twoFactorVerifySchema } from "./validation";

export const twoFactorVerifyAction = authActionClient
  .schema(twoFactorVerifySchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateLuciaSession();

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

    revalidatePath("/dashboard/settings");
  });
