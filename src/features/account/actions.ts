"use server";

import { config } from "@/config";
import RequestEmailChangeMail from "@/emails/request-email-change";
import VerifyChangeEmail from "@/emails/verify-email-change";
import {
  changeEmailSchema,
  changePasswordSchema,
  twoFactorVerifySchema,
  updateUserSchema,
} from "@/features/account/schema";
import { createTwoFactorCode, verifyTwoFactorCode } from "@/lib/auth/2fa";
import { generateEmailVerificationCode } from "@/lib/auth/email-verification";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { validateBrowserSession } from "@/lib/auth/session";
import { auth } from "@/lib/authenticator";
import { getUserByEmail, getUserById, updateUserById } from "@/features/auth/db";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/integrations/scaleway";
import { render } from "@react-email/components";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const changeEmailAction = authActionClient
  .schema(changeEmailSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    if (!user) {
      throw new ActionError("User not found");
    }

    const newEmail = parsedInput.email;

    if (newEmail === user.email) {
      throw new ActionError("Cannot change to the same email");
    }

    const existingUser = await getUserByEmail(newEmail);

    if (existingUser) {
      throw new ActionError("Email already in use");
    }

    if (user.twoFactorEnabled) {
      const { code, email } = parsedInput as { email: string; code: string };

      const verified = await verifyTwoFactorCode(user, code);

      if (!verified) {
        throw new ActionError("Invalid code");
      }

      await updateUserById(user.id, {
        email,
        emailVerified: false,
      });
    } else {
      const { email, password } = parsedInput as {
        email: string;
        password: string;
      };

      const dbUser = await getUserByEmail(user.email);

      if (!dbUser) {
        throw new ActionError("User not found");
      }

      const validPassword = await verifyPassword(dbUser.passwordHash, password);

      if (!validPassword) {
        throw new ActionError("Invalid password");
      }

      await updateUserById(user.id, {
        email,
        emailVerified: false,
      });
    }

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

export const twoFactorEnableAction = authActionClient.action(async () => {
  const { user, session } = await validateBrowserSession();
  if (!session || !user || user?.twoFactorEnabled) {
    throw new ActionError("You already have two factor authentication enabled");
  }

  await createTwoFactorCode(user);

  return redirect("/dashboard/profile/2fa");
});

export const twoFactorDisableAction = authActionClient.action(async () => {
  const { user, session } = await validateBrowserSession();
  if (!session || !user || !user.twoFactorEnabled) {
    throw new ActionError("You do not have two factor authentication enabled");
  }

  await updateUserById(user.id, {
    twoFactorEnabled: false,
    twoFactorSecret: null,
  });

  revalidatePath("/dashboard/profile");
});

export const twoFactorVerifyAction = authActionClient
  .schema(twoFactorVerifySchema)
  .action(async ({ parsedInput: { code } }) => {
    const { user, session } = await validateBrowserSession();

    if (!session || !user || user.twoFactorEnabled) {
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
  .action(async ({ parsedInput: { name } }) => {
    const { user, session } = await validateBrowserSession();
    if (!session || !user) {
      throw new ActionError("Unauthorized");
    }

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
