"use server";

import { config } from "@/config";
import AccountInReviewMail from "@/emails/account-in-review";
import VerifyMail from "@/emails/verify-email";
import { generateEmailVerificationCode } from "@/lib/auth/email-verification";
import { hashPassword } from "@/lib/auth/password";
import { validateBrowserSession } from "@/lib/auth/session";
import { auth } from "@/lib/authenticator";
import { createOrganization } from "@/lib/crud/organizations";
import { createUser, getUserByEmail } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { handleAccountCreatedEvent } from "@/lib/ms-teams";
import { actionClient, ActionError } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import stripe from "@/lib/stripe";
import { countryTaxIdMap } from "@/lib/taxid-lookup";
import { signupSchema } from "@/validations/auth/signup";
import { render } from "@react-email/components";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { alphabet, generateRandomString } from "oslo/crypto";
import Stripe from "stripe";

export const signupAction = actionClient
  .schema(signupSchema)
  .action(
    async ({
      parsedInput: {
        email,
        password,
        organizationName,
        name,
        billingAddress,
        taxId,
      },
    }) => {
      const existingSession = await validateBrowserSession();

      if (existingSession.user || existingSession.session) {
        logger.error("User is already logged in");
        throw new ActionError("User is already logged in");
      }

      const existingUser = await getUserByEmail(email);

      if (existingUser) {
        logger.error(`User already exists for email: ${email}`);
        throw new ActionError("A user with this email already exists.");
      }

      logger.info("Creating stripe customer", {
        email: email,
      });

      const stripeCustomer = await stripe.customers.create({
        email: email,
        name: organizationName,
        address: {
          line1: billingAddress.line1,
          line2: billingAddress.line2,
          city: billingAddress.city,
          state: billingAddress.state,
          postal_code: billingAddress.postalCode,
          country: billingAddress.country,
        },
      });

      if (!stripeCustomer) {
        logger.error("Failed to create stripe customer", {
          email: email,
        });
        throw new ActionError("Failed to sign up. Please try again later.");
      }

      if (taxId) {
        try {
          const taxIdType = countryTaxIdMap.get(billingAddress.country);

          if (taxIdType?.length) {
            logger.info("Adding tax id to stripe customer", {
              taxIdType: taxIdType[0],
              taxId: taxId,
            });

            await stripe.customers.createTaxId(stripeCustomer.id, {
              type: taxIdType[0] as Stripe.CustomerCreateTaxIdParams.Type,
              value: taxId,
            });
          }
        } catch (error) {
          logger.error("Failed to add tax id to stripe customer", {
            error: error,
          });
        }
      }

      logger.info("Creating organization", {
        name: organizationName,
      });

      const organization = await createOrganization({
        name: organizationName,
        appId: generateRandomString(32, alphabet("a-z", "A-Z", "0-9")),
        stripeCustomerId: stripeCustomer.id,
        taxId: taxId,
        billingAddress: billingAddress,
        active: false,
      });

      logger.info("Creating user", {
        email: email,
        organizationId: organization.id,
        name: name,
      });

      const passwordHash = await hashPassword(password);

      const user = await createUser({
        email: email.toLowerCase(),
        name: name,
        passwordHash: passwordHash,
        organizationId: organization.id,
        emailVerified: false,
        twoFactorSecret: null,
      });

      logger.info(`Created user: ${user.id}`);

      if (config.featureFlags.automaticAccountApproval) {
        const verificationCode = await generateEmailVerificationCode(
          user.id,
          user.email,
        );

        logger.info(`Sending email verification email to user: ${user.id}`);

        const emailHtml = await render(
          VerifyMail({
            name: user.name,
            verificationCode,
            verificationUrl: `${config.url}/auth/email-verification?code=${verificationCode}`,
          }),
        );

        await sendReactEmail({
          to: user.email,
          subject:
            "Complete Your Registration: Verify Your Email Address to Access Portal",
          html: emailHtml,
        });
      } else {
        const emailHtml = await render(AccountInReviewMail());

        await sendReactEmail({
          to: user.email,
          subject: "Account Verification in Progress",
          html: emailHtml,
        });

        await handleAccountCreatedEvent(organization);
      }

      const session = await auth.createSession(
        user.id,
        {},
        {
          sessionId: new ObjectId().toString(),
        },
      );

      await auth.updateLastActive(user.id);

      const sessionCookie = auth.createSessionCookie(session.id);
      cookies().set(
        sessionCookie.name,
        sessionCookie.value,
        sessionCookie.attributes,
      );

      return {
        success: true,
      };
    },
  );
