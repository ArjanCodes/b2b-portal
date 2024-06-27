"use server";

import { config } from "@/config";
import { createPasswordResetToken } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { sendMail } from "@/lib/sendgrid";
import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { requestPasswordSchema } from "./validation";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const requestPasswordAction = actionClient
  .schema(requestPasswordSchema)
  .action(async ({ parsedInput: { email } }) => {
    const user = await prisma.user.findUnique({
      where: {
        email: email.toLowerCase(),
      },
    });

    if (!user) {
      return {
        error: "Invalid input",
      };
    }

    const verificationCode = await createPasswordResetToken(user.id);
    const verificationLink =
      config.url + "/auth/reset-password/" + verificationCode;
    // TODO: Send email with verification link
    await sendMail({
      to: email,
      subject: "Reset your password",
      text: `Click here to reset your password: ${verificationLink}`,
    });
  });
