"use server";

import { validateLuciaSession, verifyTwoFactorCode } from "@/lib/auth";
import { updateSessionById } from "@/lib/crud/sessions";
import { actionClient, ActionError } from "@/lib/safe-action";
import { redirect } from "next/navigation";
import { verifyTotpSchema } from "./validation";

export const verifyTotpAction = actionClient
  .schema(verifyTotpSchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateLuciaSession();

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

    await updateSessionById(session.id, { twoFactorVerified: true });

    redirect("/dashboard");
  });
