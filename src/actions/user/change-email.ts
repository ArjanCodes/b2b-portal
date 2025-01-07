"use server";

import { config } from "@/config";
import RequestEmailChangeMail from "@/emails/request-email-change";
import VerifyChangeEmail from "@/emails/verify-email-change";
import { verifyTwoFactorCode } from "@/lib/auth/2fa";
import { generateEmailVerificationCode } from "@/lib/auth/email-verification";
import { verifyPassword } from "@/lib/auth/password";
import { getUserByEmail, updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import { changeEmailSchema } from "@/validations/user/change-email";
import { render } from "@react-email/components";
import { revalidatePath } from "next/cache";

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

    await sendReactEmail({
      to: user.email,
      subject: "Your email has been changed",
      html: oldEmailHtml,
    });

    await sendReactEmail({
      to: newEmail,
      subject: "Verify your email change",
      html: newEmailHtml,
    });

    revalidatePath("/dashboard/profile");
  });
