"use server";

import { config } from "@/config";
import { generatePasswordResetToken } from "@/lib/auth";
import { getUserByEmail } from "@/lib/crud/users";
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
    const user = await getUserByEmail(email);

    if (!user) {
      return {
        error: "Invalid input",
      };
    }

    const verificationCode = await generatePasswordResetToken(user.id);
    const verificationLink =
      config.url + "/auth/reset-password/" + verificationCode;

    await sendMail({
      to: email,
      subject: "Reset your password",
      text: `Click here to reset your password: ${verificationLink}`,
    });
  });
