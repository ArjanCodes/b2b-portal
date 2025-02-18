"use server";

import { config } from "@/config";
import AccountInReviewMail from "@/emails/account-in-review";
import VerifyMail from "@/emails/verify-email";
import { random } from "@/lib/auth/crypto";
import { generateEmailVerificationCode } from "@/lib/auth/email-verification";
import { hashPassword } from "@/lib/auth/password";
import { validateBrowserSession } from "@/lib/auth/session";
import { auth } from "@/lib/authenticator";
import { createOrganization } from "@/lib/crud/organizations";
import { createUser, getUserByEmail } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { handleAccountCreatedEvent } from "@/lib/ms-teams";
import { alphabet } from "@/lib/random";
import { actionClient, ActionError } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import stripe from "@/lib/stripe";
import { countryTaxIdMap } from "@/lib/taxid-lookup";
import { signupSchema } from "@/validations/auth/signup";
import { generateRandomString } from "@oslojs/crypto/random";
import { render } from "@react-email/components";
import { ObjectId } from "bson";
import { cookies } from "next/headers";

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

      logger.info(`Creating stripe customer for ${email}`);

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
        const taxIdTypes = countryTaxIdMap.get(billingAddress.country);

        if (!taxIdTypes || !taxIdTypes.length) {
          logger.error(
            `Failed to update tax id ${taxId} for customer ${stripeCustomer.id} with error: country not supported`,
          );
          throw new ActionError(
            "The country provided is not supported for tax ids. Please try again with a different country or leave the tax id field empty.",
          );
        }

        for (const taxIdType of taxIdTypes) {
          try {
            await stripe.customers.createTaxId(stripeCustomer.id, {
              type: taxIdType,
              value: taxId,
            });

            logger.info(
              `Successfully updated tax id ${taxId} for customer ${stripeCustomer.id}`,
            );
            break;
          } catch (error) {
            // If this is the last tax id type, throw the error
            if (taxIdType === taxIdTypes[taxIdTypes.length - 1]) {
              logger.error(
                `Failed to update tax id ${taxId} for customer ${stripeCustomer.id} with error: ${error}`,
              );
              throw new ActionError(
                "Failed to update tax id. Please check the tax id and try again.",
              );
            } else {
              logger.info(
                `Tax id type ${taxIdType} is not correct. Trying next tax id type.`,
              );
            }
          }
        }
      }

      logger.info(`Creating organization for ${organizationName}`);

      const organization = await createOrganization({
        name: organizationName,
        appId: generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), 32),
        stripeCustomerId: stripeCustomer.id,
        taxId: taxId,
        billingAddress: billingAddress,
        active: config.featureFlags.automaticAccountApproval,
      });

      logger.info(`Created organization: ${organization.id}`);

      logger.info(`Creating admin user for ${organization.id}`);

      const passwordHash = await hashPassword(password);

      const user = await createUser({
        email: email.toLowerCase(),
        name: name,
        passwordHash: passwordHash,
        organizationId: organization.id,
        emailVerified: false,
        twoFactorSecret: null,
      });

      logger.info(`Created admin user: ${user.id}`);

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
