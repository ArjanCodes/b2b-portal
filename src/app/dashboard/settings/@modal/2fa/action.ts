"use server";

import { validateSession, verifyTwoFactorCode } from "@/lib/auth";
import { updateUserById } from "@/lib/crud/users";
import {
  DEFAULT_SERVER_ERROR_MESSAGE,
  createSafeActionClient,
} from "next-safe-action";
import { twoFactorVerifySchema } from "./validation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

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
