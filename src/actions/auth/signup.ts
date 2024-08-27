"use server";

import { config } from "@/config";
import { generateEmailVerificationCode, hashPassword } from "@/lib/auth";
import { createOrganization } from "@/lib/crud/organizations";
import { createUser, getUserByEmail } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { lucia } from "@/lib/lucia";
import { actionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { signupSchema } from "@/validations/auth/signup";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { alphabet, generateRandomString } from "oslo/crypto";

export const signupAction = actionClient
  .schema(signupSchema)
  .action(
    async ({ parsedInput: { email, password, organizationName, name } }) => {
      try {
        const passwordHash = await hashPassword(password);

        const existingUser = await getUserByEmail(email);
        if (existingUser) {
          return {
            error: "Email already exists",
          };
        }

        const organization = await createOrganization({
          name: organizationName,
          appId: generateRandomString(32, alphabet("a-z", "A-Z", "0-9")),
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

        const user = await createUser({
          email: email.toLowerCase(),
          name: name,
          passwordHash: passwordHash,
          organizationId: organization.id,
          emailVerified: false,
          twoFactorSecret: null,
        });

        const verificationCode = await generateEmailVerificationCode(
          user.id,
          user.email,
        );
        await sendMail({
          to: user.email,
          subject:
            "Complete Your Registration: Verify Your Email Address for Dashboard Access",
          templateId: String(config.sendgridTemplateIds["email-verification"]),
          dynamicTemplateData: {
            name: user.name,
            verificationCode: verificationCode,
            verificationUrl: `${config.url}/auth/email-verification?code=${verificationCode}`,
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
