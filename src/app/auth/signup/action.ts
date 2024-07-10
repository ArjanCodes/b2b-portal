"use server";

import { generateEmailVerificationCode } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { lucia } from "@/lib/lucia";
import prisma from "@/lib/prisma";
import { sendMail } from "@/lib/sendgrid";
import { hash } from "@node-rs/argon2";
import { ObjectId } from "bson";
import {
  DEFAULT_SERVER_ERROR_MESSAGE,
  createSafeActionClient,
} from "next-safe-action";
import { cookies } from "next/headers";
import { signupSchema } from "./validation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const signupAction = actionClient
  .schema(signupSchema)
  .action(
    async ({ parsedInput: { email, password, organizationName, name } }) => {
      try {
        const passwordHash = await hash(password, {
          // recommended minimum parameters
          memoryCost: 19456,
          timeCost: 2,
          outputLen: 32,
          parallelism: 1,
        });

        const existingUser = await prisma.user.findUnique({
          where: {
            email: email.toLowerCase(),
          },
        });
        if (existingUser) {
          return {
            error: "Email already exists",
          };
        }

        const organization = await prisma.organization.create({
          data: {
            name: organizationName,
          },
        });

        logger.info("Organization created", {
          organizationId: organization.id,
          organizationName: organization.name,
        });

        logger.info("Creating user", {
          email: email,
          organizationId: organization.id,
          name: name,
        });

        const user = await prisma.user.create({
          data: {
            email: email.toLowerCase(),
            organizationId: organization.id,
            name: name,
            passwordHash: passwordHash,
            emailVerified: false,
            twoFactorSecret: null,
          },
        });

        const verificationCode = await generateEmailVerificationCode(
          user.id,
          user.email,
        );
        await sendMail({
          to: user.email,
          subject: "Verify your email",
          text: `Your verification code is ${verificationCode}`,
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
          logger.error("Error creating user", {
            email: email,
            organizationName: organizationName,
            name: name,
            error: error.message,
          });
        }
        logger.error("Error creating user", {
          email: email,
          organizationName: organizationName,
          name: name,
          error: error,
        });

        return {
          error: "Something went wrong. Please try again.",
        };
      }
    },
  );
