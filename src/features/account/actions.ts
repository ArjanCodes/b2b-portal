"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { render } from "react-email";
import { config } from "@/config";
import RequestEmailChangeMail from "@/emails/request-email-change";
import VerifyChangeEmail from "@/emails/verify-email-change";
import {
  changeEmailSchema,
  changePasswordSchema,
  twoFactorVerifySchema,
  updateUserSchema,
} from "@/features/account/schema";
import {
  getUserByEmail,
  getUserById,
  updateUserById,
} from "@/features/auth/db";
import { createTwoFactorCode, verifyTwoFactorCode } from "@/lib/auth/2fa";
import { generateEmailVerificationCode } from "@/lib/auth/email-verification";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { auth } from "@/lib/authenticator";
import { sendMail } from "@/lib/integrations/scaleway";
import { ActionError, authActionClient } from "@/lib/safe-action";

export const changeEmailAction = authActionClient
  .schema(changeEmailSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    const newEmail = parsedInput.email;

    if (newEmail === user.email) {
      throw new ActionError("Cannot change to the same email");
    }

    const existingUser = await getUserByEmail(newEmail);

    if (existingUser) {
      throw new ActionError("Email already in use");
    }

    // Verify the credential matching the user's auth method. The schema is a
    // union of `{ email, code }` (2FA) and `{ email, password }`; narrow on the
    // discriminating key rather than casting away the union.
    if (user.twoFactorEnabled) {
      if (!("code" in parsedInput)) {
        throw new ActionError("Invalid code");
      }

      const verified = await verifyTwoFactorCode(user, parsedInput.code);

      if (!verified) {
        throw new ActionError("Invalid code");
      }
    } else {
      if (!("password" in parsedInput)) {
        throw new ActionError("Invalid password");
      }

      const dbUser = await getUserByEmail(user.email);

      if (!dbUser) {
        throw new ActionError("User not found");
      }

      const validPassword = await verifyPassword(
        dbUser.passwordHash,
        parsedInput.password,
      );

      if (!validPassword) {
        throw new ActionError("Invalid password");
      }
    }

    await updateUserById(user.id, {
      email: newEmail,
      emailVerified: false,
    });

    // Create email verification token
    const verificationCode = await generateEmailVerificationCode(
      user.id,
      newEmail,
    );

    const oldEmailHtml = await render(
      VerifyChangeEmail({
        oldEmail: user.email,
        newEmail,
      }),
    );

    const newEmailHtml = await render(
      RequestEmailChangeMail({
        verificationCode,
        verificationUrl: `${config.url}/email-verification?code=${verificationCode}`,
      }),
    );

    await sendMail({
      to: user.email,
      subject: "Your email has been changed",
      html: oldEmailHtml,
    });

    await sendMail({
      to: newEmail,
      subject: "Verify your email change",
      html: newEmailHtml,
    });

    revalidatePath("/dashboard/profile");
  });

export const changePasswordAction = authActionClient
  .schema(changePasswordSchema)
  .action(
    async ({
      parsedInput: { currentPassword, newPassword, confirmPassword },
      ctx,
    }) => {
      if (newPassword === currentPassword) {
        throw new ActionError(
          "New password must be different from the current password",
        );
      }

      if (newPassword !== confirmPassword) {
        throw new ActionError("Passwords do not match");
      }

      const {
        user: { id: userId },
      } = ctx;

      const dbUser = await getUserById(userId);

      if (!dbUser) {
        throw new ActionError("User not found");
      }

      const validPassword = await verifyPassword(
        dbUser.passwordHash,
        currentPassword,
      );

      if (!validPassword) {
        throw new ActionError("Current password is incorrect");
      }

      const passwordHash = await hashPassword(newPassword);

      const updatedUser = await updateUserById(userId, {
        passwordHash,
      });

      // Log out user from all devices
      await auth.invalidateUserSessions(userId);

      revalidatePath("/");
      return {
        //  Return the updated user without the password hash and api key
        user: {
          id: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name,
        },
      };
    },
  );

export const twoFactorEnableAction = authActionClient.action(
  async ({ ctx }) => {
    const { user } = ctx;
    if (user.twoFactorEnabled) {
      throw new ActionError(
        "You already have two factor authentication enabled",
      );
    }

    await createTwoFactorCode(user);

    return redirect("/dashboard/profile/2fa");
  },
);

export const twoFactorDisableAction = authActionClient.action(
  async ({ ctx }) => {
    const { user } = ctx;
    if (!user.twoFactorEnabled) {
      throw new ActionError(
        "You do not have two factor authentication enabled",
      );
    }

    await updateUserById(user.id, {
      twoFactorEnabled: false,
      twoFactorSecret: null,
    });

    revalidatePath("/dashboard/profile");
  },
);

export const twoFactorVerifyAction = authActionClient
  .schema(twoFactorVerifySchema)
  .action(async ({ parsedInput: { code }, ctx }) => {
    const { user } = ctx;

    if (user.twoFactorEnabled) {
      throw new ActionError("Two factor authentication already enabled");
    }

    const verified = await verifyTwoFactorCode(user, code);

    if (!verified) {
      throw new ActionError("Invalid code");
    }

    await updateUserById(user.id, {
      twoFactorEnabled: true,
    });

    revalidatePath("/dashboard/profile");
  });

export const updateUserAction = authActionClient
  .schema(updateUserSchema)
  .action(async ({ parsedInput: { name }, ctx }) => {
    const { user } = ctx;

    const updatedUser = await updateUserById(user.id, {
      name,
    });

    revalidatePath("/dashboard/profile");
    return {
      user: {
        name: updatedUser.name,
      },
    };
  });
