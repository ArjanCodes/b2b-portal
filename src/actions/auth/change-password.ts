"use server";

import { hashPassword } from "@/lib/auth/password";
import { auth } from "@/lib/authenticator";
import {
  deletePasswordResetToken,
  findPasswordResetToken,
} from "@/lib/crud/password-reset-tokens";
import { updateUserById } from "@/lib/crud/users";
import { isWithinExpirationDate } from "@/lib/date";
import { logger } from "@/lib/logger";
import { handleActivateAccountEvent } from "@/lib/ms-teams";
import { actionClient, ActionError } from "@/lib/safe-action";
import { changePasswordSchema } from "@/validations/auth/change-password";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import { ObjectId } from "bson";
import { cookies } from "next/headers";

export const changePasswordAction = actionClient
  .schema(changePasswordSchema)
  .action(async ({ parsedInput: { password, confirmPassword, token } }) => {
    if (password !== confirmPassword) {
      throw new ActionError("The passwords do not match");
    }
    logger.info(`Searching for password reset token with token: ${token}`);

    const tokenHash = encodeHexLowerCase(
      sha256(new TextEncoder().encode(token)),
    );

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

    const user = await updateUserById(verificationToken.userId, {
      passwordHash: passwordHash,
      emailVerified: true,
    });

    logger.info(`Password changed for user: ${verificationToken.userId}`);

    const session = await auth.createSession(
      verificationToken.userId,
      {},
      {
        sessionId: new ObjectId().toString(),
      },
    );

    if (!user.lastActive) {
      await handleActivateAccountEvent(user);
    }

    await auth.updateLastActive(verificationToken.userId);

    const sessionCookie = auth.createSessionCookie(session.id);
    cookies().set(
      sessionCookie.name,
      sessionCookie.value,
      sessionCookie.attributes,
    );

    return {
      success: true,
    };
  });
