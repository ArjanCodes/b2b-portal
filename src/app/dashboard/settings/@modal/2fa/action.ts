"use server";

import { validateSession, verifyTwoFactorCode } from "@/lib/auth";
import { updateUserById } from "@/lib/crud/users";
import { actionClient, ActionError } from "@/lib/safe-action";
import { twoFactorVerifySchema } from "./validation";

export const twoFactorVerifyAction = actionClient
  .schema(twoFactorVerifySchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateSession();

    if (!session || !user || user.twoFactorEnabled) {
      throw new ActionError("Unauthorized");
    }

    const verified = await verifyTwoFactorCode(user, code);

    if (!verified) {
      return {
        error: "Invalid verification code",
      };
    }

    await updateUserById(user.id, {
      twoFactorEnabled: true,
    });
  });
