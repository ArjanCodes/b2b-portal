"use server";

import { verifyTwoFactorCode } from "@/lib/auth/2fa";
import { validateBrowserSession } from "@/lib/auth/session";
import { updateSessionById } from "@/lib/crud/sessions";
import { logger } from "@/lib/logger";
import { actionClient, ActionError } from "@/lib/safe-action";
import { verifyTotpSchema } from "@/validations/auth/verify-totp";

export const verifyTotpAction = actionClient
  .schema(verifyTotpSchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateBrowserSession();

    if (!session || !user) {
      logger.error(`Unauthorized`);
      throw new ActionError("Unauthorized");
    }

    if (!user.twoFactorEnabled || session.twoFactorVerified) {
      logger.error(`User ${user.id} does not have two-factor enabled`);
      throw new ActionError("Unauthorized");
    }

    const verified = await verifyTwoFactorCode(user, code);

    if (!verified) {
      throw new ActionError("Invalid or expired code. Please try again.");
    }

    await updateSessionById(session.id, { twoFactorVerified: true });
    logger.info("Two-factor code verified successfully");

    return {
      success: true,
    };
  });
