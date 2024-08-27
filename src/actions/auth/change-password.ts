"use server";

import { hashPassword } from "@/lib/auth";
import {
  deletePasswordResetToken,
  findPasswordResetToken,
} from "@/lib/crud/password-reset-tokens";

import { updateUserById } from "@/lib/crud/users";
import { lucia } from "@/lib/lucia";
import { actionClient } from "@/lib/safe-action";
import { resetPasswordSchema } from "@/validations/auth/change-password";
import { isWithinExpirationDate } from "oslo";
import { sha256 } from "oslo/crypto";
import { encodeHex } from "oslo/encoding";

export const changePasswordAction = actionClient
  .schema(resetPasswordSchema)
  .action(async ({ parsedInput: { password, confirmPassword, token } }) => {
    if (password !== confirmPassword) {
      return {
        error: "Passwords do not match",
      };
    }

    const tokenHash = encodeHex(await sha256(new TextEncoder().encode(token)));

    const verificationToken = await findPasswordResetToken({
      tokenHash,
    });

    if (
      !verificationToken ||
      !isWithinExpirationDate(verificationToken.expiresAt)
    ) {
      return {
        error: "Invalid or expired token",
      };
    }

    await deletePasswordResetToken({
      id: verificationToken.id,
      tokenHash,
    });

    await lucia.invalidateUserSessions(verificationToken.userId);
    const passwordHash = await hashPassword(password);

    await updateUserById(verificationToken.userId, {
      passwordHash: passwordHash,
    });
  });
