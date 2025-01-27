"use server";

import { config } from "@/config";
import VerifyMail from "@/emails/verify-email";
import {
  generateEmailVerificationCode,
  verifyEmailVerificationCode,
} from "@/lib/auth/email-verification";
import { validateBrowserSession } from "@/lib/auth/session";
import { auth } from "@/lib/authenticator";
import {
  deleteEmailVerificationCodesByUserId,
  searchEmailVerificationCodes,
} from "@/lib/crud/email-verification-codes";
import { updateUserById } from "@/lib/crud/users";
import { actionClient, ActionError } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import { verifyEmailSchema } from "@/validations/auth/verify-email";
import { render } from "@react-email/components";
import { ObjectId } from "bson";
import { cookies } from "next/headers";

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

  const options = {
    to: user.email,
    from: process.env.SENDGRID_FROM_EMAIL,
    subject: "Verify your email",
    html: emailHtml,
  };

  await sendReactEmail(options);

  return {
    success: true,
  };
});
