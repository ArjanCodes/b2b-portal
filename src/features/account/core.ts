import { render } from "react-email";
import type { z } from "zod";
import RequestEmailChangeMail from "@/emails/request-email-change";
import VerifyChangeEmail from "@/emails/verify-email-change";
import type { changeEmailSchema } from "@/features/account/schema";
import { getUserByEmail, updateUserById } from "@/features/auth/db";
import { verifyTwoFactorCode } from "@/lib/auth/2fa";
import type { User } from "@/lib/auth/core";
import {
  emailVerificationUrl,
  generateEmailVerificationCode,
} from "@/lib/auth/email-verification";
import { verifyPassword } from "@/lib/auth/password";
import { DomainError } from "@/lib/errors";
import { sendMail } from "@/lib/integrations/scaleway";

export async function changeEmail(
  user: User,
  input: z.infer<typeof changeEmailSchema>,
) {
  const newEmail = input.email;

  if (newEmail === user.email) {
    throw new DomainError("Cannot change to the same email");
  }

  const existingUser = await getUserByEmail(newEmail);

  if (existingUser) {
    throw new DomainError("Email already in use");
  }

  if (user.twoFactorEnabled) {
    if (!("code" in input)) {
      throw new DomainError("Invalid code");
    }

    const verified = await verifyTwoFactorCode(user, input.code);

    if (!verified) {
      throw new DomainError("Invalid code");
    }
  } else {
    if (!("password" in input)) {
      throw new DomainError("Invalid password");
    }

    const dbUser = await getUserByEmail(user.email);

    if (!dbUser) {
      throw new DomainError("User not found");
    }

    const validPassword = await verifyPassword(
      dbUser.passwordHash,
      input.password,
    );

    if (!validPassword) {
      throw new DomainError("Invalid password");
    }
  }

  await updateUserById(user.id, {
    email: newEmail,
    emailVerified: false,
  });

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
      verificationUrl: emailVerificationUrl(verificationCode),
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
}
