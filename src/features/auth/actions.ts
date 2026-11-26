"use server";

import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import { ObjectId } from "bson";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { render } from "react-email";
import { config } from "@/config";
import AccountInReviewMail from "@/emails/account-in-review";
import VerifyMail from "@/emails/verify-email";
import {
  acceptInvitation,
  verifyTwoFactorCodeWithinLimit,
} from "@/features/auth/core";
import {
  deleteEmailVerificationCodesByUserId,
  deletePasswordResetToken,
  findEmailVerificationCodeByUserId,
  findPasswordResetToken,
  getUserByEmail,
  getUserById,
  updateSessionById,
  updateUserById,
} from "@/features/auth/db";
import { sendPasswordResetLink } from "@/features/auth/password-reset-mail";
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
import { recordEvent } from "@/features/events/core";
import { provisionOrganization } from "@/features/organizations/core";
import { getOrganizationById } from "@/features/organizations/db";
import {
  emailVerificationUrl,
  generateEmailVerificationCode,
  verifyEmailVerificationCode,
} from "@/lib/auth/email-verification";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  afterLoginRoute,
  isTwoFactorPending,
  TWO_FACTOR_REQUIRED_MESSAGE,
  withReturnPath,
} from "@/lib/auth/policy";
import {
  clearSessionCookie,
  getCurrentSession,
  setSessionCookie,
  startSession,
} from "@/lib/auth/session";
import { auth } from "@/lib/authenticator";
import { bestEffort } from "@/lib/helpers/best-effort";
import { isWithinExpirationDate } from "@/lib/helpers/date";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";
import {
  ActionError,
  authActionClient,
  publicActionClient,
  sessionActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

export const loginAction = publicActionClient
  .inputSchema(loginSchema)
  .action(async ({ parsedInput: { email, password, next } }) => {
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

    const session = await startSession(existingUser.id, {
      twoFactorVerified: existingUser.twoFactorEnabled ? false : undefined,
    });

    if (isTwoFactorPending(existingUser, session)) {
      return redirect(withReturnPath("/auth/login/2fa", next));
    }

    return redirect(afterLoginRoute(existingUser, next));
  });

export const logoutAction = sessionActionClient.action(async () => {
  const authed = await getCurrentSession();
  if (!authed) {
    return {
      error: "Unauthorized",
    };
  }

  await auth.invalidateSession(authed.session.id);

  await clearSessionCookie();
  return redirect("/auth/login");
});

export const signupAction = publicActionClient
  .inputSchema(signupSchema)
  .action(
    async ({
      parsedInput: {
        email,
        password,
        organizationName,
        name,
        billingAddress,
        taxId,
        currency,
      },
    }) => {
      const existingSession = await getCurrentSession();

      if (existingSession) {
        logger.error("User is already logged in");
        throw new ActionError("User is already logged in");
      }

      const existingUser = await getUserByEmail(email);

      if (existingUser) {
        logger.error(`User already exists for email: ${email}`);
        throw new ActionError("A user with this email already exists.");
      }

      const { organization, user } = await provisionOrganization({
        stripeCustomer: {
          create: {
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
          },
        },
        taxId: taxId ? { value: taxId, country: billingAddress.country } : null,
        organization: {
          name: organizationName,
          billingEmail: email.toLowerCase(),
          taxId: taxId,
          currency,
          billingAddress: billingAddress,
          status: config.featureFlags.automaticAccountApproval
            ? "ACTIVE"
            : "PENDING",
        },
        adminUser: {
          email: email.toLowerCase(),
          name: name,
          passwordHash: await hashPassword(password),
          emailVerified: false,
          twoFactorSecret: null,
        },
      });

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
          verificationUrl: emailVerificationUrl(verificationCode),
        }),
      );

      await sendMail({
        to: user.email,
        subject:
          "Complete Your Registration: Verify Your Email Address to Access Portal",
        html: verifyEmailHtml,
      });

      await recordEvent({
        organizationId: organization.id,
        payload: {
          type: "account_created",
          organizationName: organization.name,
        },
      });

      await startSession(user.id);

      return {
        success: true,
      };
    },
  );

export const acceptInvitationAction = publicActionClient
  .inputSchema(acceptInvitationSchema)
  .action(async ({ parsedInput }) => {
    const user = await acceptInvitation(parsedInput);

    await startSession(user.id);

    redirect("/dashboard");

    return {};
  });

export const changePasswordAction = publicActionClient
  .inputSchema(changePasswordSchema)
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

    if (!user.lastActive) {
      await bestEffort("record account_activated event", async () => {
        const organization = await getOrganizationById(user.organizationId);
        if (!organization) {
          logger.error(
            `Organization ${user.organizationId} not found when recording account_activated for user ${user.id}`,
          );
          return;
        }
        await recordEvent({
          organizationId: organization.id,
          payload: {
            type: "account_activated",
            organizationName: organization.name,
            userEmail: user.email,
          },
        });
      });
    }

    await startSession(verificationToken.userId);

    return {
      success: true,
    };
  });

export const requestResetPasswordAction = publicActionClient
  .inputSchema(requestResetPasswordSchema)
  .action(async ({ parsedInput: { email } }) => {
    const user = await getUserByEmail(email);

    if (!user) {
      logger.error(`User not found for email: ${email}`);
      throw new ActionError("User not found");
    }

    await sendPasswordResetLink(user);

    return {
      success: true,
    };
  });

export const verifyEmailAction = publicActionClient
  .inputSchema(verifyEmailSchema)
  .action(async ({ parsedInput: { code } }) => {
    const authed = await getCurrentSession();

    if (!authed) {
      throw new ActionError(
        "You are not authorized to perform this action. Please log in.",
      );
    }

    const { user, session } = authed;

    if (isTwoFactorPending(user, session)) {
      throw new ActionError(TWO_FACTOR_REQUIRED_MESSAGE);
    }

    const validCode = await verifyEmailVerificationCode(user, code);
    if (!validCode) {
      throw new ActionError("Invalid verification code. Please try again.");
    }

    await auth.invalidateUserSessions(user.id);

    await updateUserById(user.id, {
      emailVerified: true,
    });

    await startSession(user.id, {
      twoFactorVerified: true,
    });

    return {
      emailVerified: true,
    };
  });

export const resendEmailVerificationAction = publicActionClient.action(
  async () => {
    const authed = await getCurrentSession();

    if (!authed) {
      throw new ActionError(
        "You are not authorized to perform this action. Please log in.",
      );
    }

    const { user, session } = authed;

    if (isTwoFactorPending(user, session)) {
      throw new ActionError(TWO_FACTOR_REQUIRED_MESSAGE);
    }

    if (user.emailVerified) {
      throw new ActionError("Your email is already verified");
    }

    const existingCode = await findEmailVerificationCodeByUserId(user.id);

    if (existingCode) {
      await deleteEmailVerificationCodesByUserId(user.id);
    }

    const verificationCode = await generateEmailVerificationCode(
      user.id,
      user.email,
    );

    const emailHtml = await render(
      VerifyMail({
        verificationCode,
        verificationUrl: emailVerificationUrl(verificationCode),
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
  },
);

export const verifyTotpAction = publicActionClient
  .inputSchema(verifyTotpSchema)
  .action(async ({ parsedInput: { code, next } }) => {
    const authed = await getCurrentSession();

    if (!authed) {
      logger.error(`Unauthorized`);
      throw new ActionError("Unauthorized");
    }

    const { user, session } = authed;

    if (!isTwoFactorPending(user, session)) {
      logger.error(`User ${user.id} does not have two-factor enabled`);
      throw new ActionError("Unauthorized");
    }

    await verifyTwoFactorCodeWithinLimit(user, code);

    await updateSessionById(session.id, { twoFactorVerified: true });
    logger.info("Two-factor code verified successfully");

    return redirect(afterLoginRoute(user, next));
  });

export const impersonateUser = sysAdminActionClient
  .inputSchema(impersonateUserSchema)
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

    logger.info(`Impersonation cookie created for user ${userId}`);

    // Skip startSession so impersonation does not update the user's lastActive.
    const session = await auth.createSession(
      userId,
      { impersonatedBy: ctx.user.id, twoFactorVerified: true },
      {
        sessionId: new ObjectId().toString(),
      },
    );
    await setSessionCookie(session.id);

    logger.info(`Session cookie updated for user ${userId}`);

    revalidatePath("/");

    redirect("/dashboard");
  });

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
  await clearSessionCookie();

  logger.info(`Session cookie cleared for user ${user.id}`);

  return redirect("/auth/login");
});
