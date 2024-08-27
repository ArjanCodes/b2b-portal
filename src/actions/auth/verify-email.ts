"use server";

import { validateLuciaSession, verifyEmailVerificationCode } from "@/lib/auth";
import { updateUserById } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { lucia } from "@/lib/lucia";
import { actionClient } from "@/lib/safe-action";
import { verifyEmailSchema } from "@/validations/auth/verify-email";
import { ObjectId } from "bson";
import { cookies } from "next/headers";

export const verifyEmailAction = actionClient
  .schema(verifyEmailSchema)
  .action(async ({ parsedInput: { code } }) => {
    try {
      const { user } = await validateLuciaSession();

      if (!user) {
        return {
          error:
            "You are not authorized to perform this action. Please log in.",
        };
      }

      const validCode = await verifyEmailVerificationCode(user, code);
      if (!validCode) {
        return {
          error: "Invalid verification code. Please try again.",
        };
      }

      await lucia.invalidateUserSessions(user.id);

      await updateUserById(user.id, {
        emailVerified: true,
      });

      const session = await lucia.createSession(
        user.id,
        {},
        {
          sessionId: new ObjectId().toString(),
        },
      );
      const sessionCookie = lucia.createSessionCookie(session.id);
      cookies().set(
        sessionCookie.name,
        sessionCookie.value,
        sessionCookie.attributes,
      );
    } catch (error) {
      if (error instanceof Error) {
        logger.error("Error verifying email", { error });
      }
      logger.error("Error verifying email", { error });

      return {
        error: "Something went wrong. Please try again.",
      };
    }
  });
