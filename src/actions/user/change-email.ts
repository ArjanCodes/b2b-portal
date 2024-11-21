"use server";

import { config } from "@/config";
import { verifyTwoFactorCode } from "@/lib/auth/2fa";
import { generateEmailVerificationCode } from "@/lib/auth/email-verification";
import { verifyPassword } from "@/lib/auth/password";
import { getUserByEmail, updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { changeEmailSchema } from "@/validations/user/change-email";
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

    await sendMail({
      to: user.email,
      subject: "Your email has been changed",
      templateId: String(config.sendgridTemplateIds["verify-email-change"]),
      dynamicTemplateData: {
        oldEmail: user.email,
        newEmail: newEmail,
      },
    });

    await sendMail({
      to: newEmail,
      subject: "Verify your email",
      templateId: String(config.sendgridTemplateIds["change-email"]),
      dynamicTemplateData: {
        verificationCode,
        verificationUrl: `${config.url}/email-verification?code=${verificationCode}`,
      },
    });

    revalidatePath("/dashboard/profile");
  });
