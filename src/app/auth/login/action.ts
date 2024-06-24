"use server";

import { lucia } from "@/lib/lucia";
import prisma from "@/lib/prisma";
import { verify } from "@node-rs/argon2";
import { ObjectId } from "bson";
import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { cookies } from "next/headers";
import { loginSchema } from "./validation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const loginAction = actionClient
  .schema(loginSchema)
  .action(async ({ parsedInput: { email, password } }) => {
    try {
      const existingUser = await prisma.user.findUnique({
        where: {
          email: email.toLowerCase(),
        },
      });
      if (!existingUser) {
        return {
          error: "Incorrect email or password",
        };
      }

      const validPassword = await verify(existingUser.passwordHash, password, {
        memoryCost: 19456,
        timeCost: 2,
        outputLen: 32,
        parallelism: 1,
      });
      if (!validPassword) {
        return {
          error: "Incorrect email or password",
        };
      }

      const session = await lucia.createSession(
        existingUser.id,
        {},
        {
          sessionId: new ObjectId().toString(),
        }
      );
      const sessionCookie = lucia.createSessionCookie(session.id);
      cookies().set(
        sessionCookie.name,
        sessionCookie.value,
        sessionCookie.attributes
      );

      return {
        data: {
          message: "Login successful",
        },
      };
    } catch (error) {
      if (error instanceof Error) console.error(error.message);
      console.error(error);

      return {
        error: "Something went wrong. Please try again.",
      };
    }
  });
