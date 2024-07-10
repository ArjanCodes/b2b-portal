"use server";

import { validateSession, verifyVerificationCode } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { lucia } from "@/lib/lucia";
import prisma from "@/lib/prisma";
import { ObjectId } from "bson";
import {
  DEFAULT_SERVER_ERROR_MESSAGE,
  createSafeActionClient,
} from "next-safe-action";
import { cookies } from "next/headers";
import { verifyEmailSchema } from "./validation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const verifyEmailAction = actionClient
  .schema(verifyEmailSchema)
  .action(async ({ parsedInput: { code } }) => {
    try {
      const { user } = await validateSession();

      if (!user) {
        return {
          error:
            "You are not authorized to perform this action. Please log in.",
        };
      }

      const validCode = await verifyVerificationCode(user, code);
      if (!validCode) {
        return {
          error: "Invalid verification code. Please try again.",
        };
      }

      await lucia.invalidateUserSessions(user.id);
      await prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          emailVerified: true,
        },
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
