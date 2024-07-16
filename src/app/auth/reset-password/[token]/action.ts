"use server";

import {
  deletePasswordResetToken,
  findPasswordResetToken,
} from "@/lib/crud/passwordResetTokens";
import { updateUserById } from "@/lib/crud/users";
import { lucia } from "@/lib/lucia";
import { hash } from "@node-rs/argon2";
import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { isWithinExpirationDate } from "oslo";
import { sha256 } from "oslo/crypto";
import { encodeHex } from "oslo/encoding";
import { changePasswordSchema } from "./validation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const changePasswordAction = actionClient
  .schema(changePasswordSchema)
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
    const passwordHash = await hash(password, {
      // recommended minimum parameters
      memoryCost: 19456,
      timeCost: 2,
      outputLen: 32,
      parallelism: 1,
    });

    await updateUserById(verificationToken.userId, {
      passwordHash: passwordHash,
    });
  });
