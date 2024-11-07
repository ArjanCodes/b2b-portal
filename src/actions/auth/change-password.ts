"use server";

import { hashPassword } from "@/lib/auth/password";
import { auth } from "@/lib/authenticator";
import {
  deletePasswordResetToken,
  findPasswordResetToken,
} from "@/lib/crud/password-reset-tokens";
import { updateUserById } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { actionClient, ActionError } from "@/lib/safe-action";
import { changePasswordSchema } from "@/validations/auth/change-password";
import { isWithinExpirationDate } from "oslo";
import { sha256 } from "oslo/crypto";
import { encodeHex } from "oslo/encoding";

export const changePasswordAction = actionClient
  .schema(changePasswordSchema)
  .action(async ({ parsedInput: { password, confirmPassword, token } }) => {
    if (password !== confirmPassword) {
      throw new ActionError("The passwords do not match");
    }
    logger.info(`Searching for password reset token with token: ${token}`);

    const tokenHash = encodeHex(await sha256(new TextEncoder().encode(token)));

    const verificationToken = await findPasswordResetToken({
      tokenHash,
    });

    if (
      !verificationToken ||
      !isWithinExpirationDate(verificationToken.expiresAt)
    ) {
      logger.error(`Token not found or expired for token: ${token}`);
      throw new ActionError(
        "Invalid or expired token. Please request a new one.",
      );
    }

    logger.info(`Deleting password reset token with token: ${token}`);

    await deletePasswordResetToken({
      id: verificationToken.id,
      tokenHash,
    });

    logger.info(
      `Invalidating all sessions for user: ${verificationToken.userId}`,
    );

    await auth.invalidateUserSessions(verificationToken.userId);
    const passwordHash = await hashPassword(password);

    logger.info(
      `Updating user with new password for user: ${verificationToken.userId}`,
    );

    await updateUserById(verificationToken.userId, {
      passwordHash: passwordHash,
    });

    return {
      success: true,
    };
  });
