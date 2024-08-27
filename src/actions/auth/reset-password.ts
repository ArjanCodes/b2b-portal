"use server";

import { config } from "@/config";
import { generatePasswordResetToken } from "@/lib/auth";
import { getUserByEmail } from "@/lib/crud/users";
import { actionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { requestResetPasswordSchema } from "@/validations/auth/reset-password";

export const requestResetPasswordAction = actionClient
  .schema(requestResetPasswordSchema)
  .action(async ({ parsedInput: { email } }) => {
    const user = await getUserByEmail(email);

    if (!user) {
      return {
        error: "Invalid input",
      };
    }

    const verificationCode = await generatePasswordResetToken(user.id);
    const verificationUrl =
      config.url + "/auth/reset-password/" + verificationCode;

    await sendMail({
      to: email,
      subject: "Reset your password",
      templateId: String(config.sendgridTemplateIds["reset-password"]),
      dynamicTemplateData: {
        verificationUrl,
      },
    });
  });
