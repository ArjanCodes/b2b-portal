"use server";

import { generateEmailVerificationCode, verifyTwoFactorCode } from "@/lib/auth";
import { getUserByEmail, updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { verify } from "@node-rs/argon2";
import { revalidatePath } from "next/cache";
import { changeEmailSchema } from "./validation";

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

      const validPassword = await verify(dbUser.passwordHash, password, {
        memoryCost: 19456,
        timeCost: 2,
        outputLen: 32,
        parallelism: 1,
      });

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
      text: `Your new email is ${parsedInput.email}, if you did not request this change please contact support.`,
    });

    await sendMail({
      to: newEmail,
      subject: "Verify your email",
      text: `Your verification code is ${verificationCode}`,
    });

    revalidatePath("/dashboard/settings");
  });
