"use server";

import { config } from "@/config";
import { generatePasswordResetToken } from "@/lib/auth/password-reset";
import { getUserByEmail } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { actionClient, ActionError } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { requestResetPasswordSchema } from "@/validations/auth/reset-password";

export const requestResetPasswordAction = actionClient
  .schema(requestResetPasswordSchema)
  .action(async ({ parsedInput: { email } }) => {
    const user = await getUserByEmail(email);

    if (!user) {
      logger.error(`User not found for email: ${email}`);
      throw new ActionError("User not found");
    }

    logger.info(`Generating password reset token for user: ${user.id}`);
    const verificationCode = await generatePasswordResetToken(user.id);

    logger.info(`Sending password reset email to user: ${user.id}`);
    await sendMail({
      to: email,
      subject: "Reset your password",
      templateId: String(config.sendgridTemplateIds["reset-password"]),
      dynamicTemplateData: {
        verificationUrl:
          config.url + "/auth/reset-password/" + verificationCode,
      },
    });

    return {
      success: true,
    };
  });
