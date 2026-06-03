"use server";

import { config } from "@/config";
import AccountInReviewMail from "@/emails/account-in-review";
import ResetPasswordMail from "@/emails/reset-password";
import VerifyMail from "@/emails/verify-email";
import {
  deleteEmailVerificationCodesByUserId,
  deletePasswordResetToken,
  findPasswordResetToken,
  searchEmailVerificationCodes,
} from "@/features/auth/db";
import {
  acceptInvitationSchema,
  changePasswordSchema,
  impersonateUserSchema,
  loginSchema,
  requestResetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
  verifyTotpSchema,
} from "@/features/auth/schema";
import {
  createOrganization,
  deleteInvitationById,
  getInvitationByCode,
  getOrganizationById,
  updateOrganizationById,
} from "@/features/organizations/db";
import { verifyTwoFactorCode } from "@/lib/auth/2fa";
import { random } from "@/lib/auth/crypto";
import {
  generateEmailVerificationCode,
  verifyEmailVerificationCode,
} from "@/lib/auth/email-verification";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generatePasswordResetToken } from "@/lib/auth/password-reset";
import { validateBrowserSession } from "@/lib/auth/session";
import { auth } from "@/lib/authenticator";
import { countryTaxIdMap } from "@/lib/helpers/country";
import { updateSessionById } from "@/features/auth/db";
import {
  createUser,
  getUserByEmail,
  getUserById,
  updateUserById,
} from "@/features/auth/db";
import { isWithinExpirationDate } from "@/lib/helpers/date";
import { logger } from "@/lib/helpers/logger";
import { alphabet } from "@/lib/helpers/random";
import {
  ActionError,
  actionClient,
  authActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";
import { sendMail } from "@/lib/integrations/scaleway";
import stripe from "@/lib/integrations/stripe";
import {
  handleAccountCreatedEvent,
  handleActivateAccountEvent,
} from "@/lib/integrations/teams";
import { generateRandomString } from "@oslojs/crypto/random";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import { render } from "@react-email/components";
import { ObjectId } from "bson";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const loginAction = actionClient
  .schema(loginSchema)
  .action(async ({ parsedInput: { email, password } }) => {
    const existingUser = await getUserByEmail(email);
    if (!existingUser) {
      throw new ActionError("Incorrect email or password");
    }

    const validPassword = await verifyPassword(
      existingUser.passwordHash,
      password,
    );

    if (!validPassword) {
      throw new ActionError("Incorrect email or password");
    }

    const session = await auth.createSession(
      existingUser.id,
      {
        twoFactorVerified: existingUser.twoFactorEnabled ? false : undefined,
      },
      {
        sessionId: new ObjectId().toString(),
      },
    );

    await auth.updateLastActive(existingUser.id);

    const sessionCookie = auth.createSessionCookie(session.id);
    cookies().set(
      sessionCookie.name,
      sessionCookie.value,
      sessionCookie.attributes,
    );

    if (existingUser.twoFactorEnabled && !session.twoFactorVerified) {
      return redirect("/auth/login/2fa");
    }

    return redirect("/dashboard");
  });

export const logoutAction = authActionClient.action(async ({ ctx }) => {
  const session = ctx.session;
  if (!session) {
    return {
      error: "Unauthorized",
    };
  }

  await auth.invalidateSession(session.id);

  const sessionCookie = auth.createBlankSessionCookie();
  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );
  return redirect("/auth/login");
});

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
              `Successfully updated tax id for customer ${stripeCustomer.id}`,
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
        billingEmail: email.toLowerCase(),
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

      const accountInReviewHtml = await render(AccountInReviewMail());

      await sendMail({
        to: user.email,
        subject: "Account Verification in Progress",
        html: accountInReviewHtml,
      });

      const verificationCode = await generateEmailVerificationCode(
        user.id,
        user.email,
      );

      logger.info(`Sending email verification email to user: ${user.id}`);

      const verifyEmailHtml = await render(
        VerifyMail({
          name: user.name,
          verificationCode,
          verificationUrl: `${config.url}/auth/email-verification?code=${verificationCode}`,
        }),
      );

      await sendMail({
        to: user.email,
        subject:
          "Complete Your Registration: Verify Your Email Address to Access Portal",
        html: verifyEmailHtml,
      });

      await handleAccountCreatedEvent(organization);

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

export const acceptInvitationAction = actionClient
  .schema(acceptInvitationSchema)
  .action(async ({ parsedInput: { email, password, code } }) => {
    const invitation = await getInvitationByCode(code);

    if (!invitation || invitation.email !== email) {
      throw new ActionError("Invalid invitation code");
    }

    if (invitation.status !== "PENDING") {
      throw new ActionError("Invitation has already been accepted");
    }

    if (invitation.expiresAt < new Date()) {
      throw new ActionError("Invitation has expired");
    }

    await deleteInvitationById(invitation.id);

    const hashedPassword = await hashPassword(password);

    const user = await createUser({
      organizationId: invitation.organizationId,
      name: invitation.name || "",
      email,
      emailVerified: true,
      passwordHash: hashedPassword,
      role: invitation.role || "ADMIN",
    });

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

    redirect("/dashboard");

    return {};
  });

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

export const requestResetPasswordAction = actionClient
  .schema(requestResetPasswordSchema)
  .action(async ({ parsedInput: { email } }) => {
    const user = await getUserByEmail(email);

    if (!user) {
      logger.error(`User not found for email: ${email}`);
      throw new ActionError("User not found");
    }

    logger.info(`Generating password reset token for user: ${user.id}`);
    const verificationCode = await generatePasswordResetToken(user.id);

    logger.info(`Sending password reset email to user: ${user.id}`);

    const emailHtml = await render(
      ResetPasswordMail({
        resetPasswordUrl:
          config.url + "/auth/reset-password/" + verificationCode,
      }),
    );

    await sendMail({
      to: email,
      subject: "Reset your password",
      html: emailHtml,
    });

    return {
      success: true,
    };
  });

export const verifyEmailAction = actionClient
  .schema(verifyEmailSchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user } = await validateBrowserSession();

    if (!user) {
      throw new ActionError(
        "You are not authorized to perform this action. Please log in.",
      );
    }

    const validCode = await verifyEmailVerificationCode(user, code);
    if (!validCode) {
      throw new ActionError("Invalid verification code. Please try again.");
    }

    await auth.invalidateUserSessions(user.id);

    await updateUserById(user.id, {
      emailVerified: true,
    });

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
      emailVerified: true,
    };
  });

export const resendEmailVerificationAction = actionClient.action(async () => {
  const { user } = await validateBrowserSession();

  if (!user) {
    throw new ActionError(
      "You are not authorized to perform this action. Please log in.",
    );
  }

  if (user.emailVerified) {
    throw new ActionError("Your email is already verified");
  }

  const existingCodes = await searchEmailVerificationCodes({
    userId: user.id,
  });

  if (existingCodes.length > 0) {
    await deleteEmailVerificationCodesByUserId(user.id);
  }

  const verificationCode = await generateEmailVerificationCode(
    user.id,
    user.email,
  );

  const emailHtml = await render(
    VerifyMail({
      verificationCode,
      verificationUrl: `${config.url}/email-verification?code=${verificationCode}`,
      name: user.name,
    }),
  );

  await sendMail({
    to: user.email,
    subject: "Verify your email",
    html: emailHtml,
  });

  return {
    success: true,
  };
});

export const verifyTotpAction = actionClient
  .schema(verifyTotpSchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateBrowserSession();

    if (!session || !user) {
      logger.error(`Unauthorized`);
      throw new ActionError("Unauthorized");
    }

    if (!user.twoFactorEnabled || session.twoFactorVerified) {
      logger.error(`User ${user.id} does not have two-factor enabled`);
      throw new ActionError("Unauthorized");
    }

    const verified = await verifyTwoFactorCode(user, code);

    if (!verified) {
      throw new ActionError("Invalid or expired code. Please try again.");
    }

    await updateSessionById(session.id, { twoFactorVerified: true });
    logger.info("Two-factor code verified successfully");

    return {
      success: true,
    };
  });

export const impersonateUser = sysAdminActionClient
  .schema(impersonateUserSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { userId } = parsedInput;
    logger.info(`Impersonating user ${userId} as sys admin ${ctx.user.id}`);

    const user = await getUserById(userId);

    if (!user) {
      logger.error(`User ${userId} not found`);
      throw new ActionError("User not found");
    }

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      logger.error(`Organization ${user.organizationId} not found`);
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      await updateOrganizationById(organization.id, { active: true });
      logger.info(`Organization ${organization.id} reactivated`);
    }

    logger.info(`Impersonation cookie created for user ${userId}`);

    // Update auth session cookie
    const session = await auth.createSession(
      userId,
      { impersonatedBy: ctx.user.id },
      {
        sessionId: new ObjectId().toString(),
      },
    );
    const sessionCookie = auth.createSessionCookie(session.id);
    cookies().set(
      sessionCookie.name,
      sessionCookie.value,
      sessionCookie.attributes,
    );

    logger.info(`Session cookie updated for user ${userId}`);

    revalidatePath("/");

    redirect("/dashboard");
  });

/**
This allows to end the impersonation of a user. It clears the impersonation cookie and logs the user out for security purposes.
*/
export const endImpersonation = authActionClient.action(async ({ ctx }) => {
  const { user, session } = ctx;

  if (!user || !session) {
    logger.error("User or session not found");
    throw new ActionError("Unauthorized");
  }

  if (!session.impersonatedBy) {
    logger.error("User is not impersonating");
    throw new ActionError("User is not impersonating");
  }

  logger.info(
    `Ending impersonation for user ${user.id} at ${new Date().toISOString()}`,
  );

  await auth.invalidateSession(session.id);
  const sessionCookie = auth.createBlankSessionCookie();

  logger.info(`Session cookie cleared for user ${user.id}`);

  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );

  return redirect("/auth/login");
});
