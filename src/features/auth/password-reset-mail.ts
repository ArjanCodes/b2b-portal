import { render } from "react-email";
import { config } from "@/config";
import ResetPasswordMail from "@/emails/reset-password";
import { generatePasswordResetToken } from "@/lib/auth/password-reset";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";

export async function sendPasswordResetLink(user: {
  id: string;
  email: string;
}) {
  logger.info(`Generating password reset token for user: ${user.id}`);
  const token = await generatePasswordResetToken(user.id);

  logger.info(`Sending password reset email to user: ${user.id}`);
  const emailHtml = await render(
    ResetPasswordMail({
      resetPasswordUrl: `${config.url}/auth/reset-password/${token}`,
    }),
  );

  await sendMail({
    to: user.email,
    subject: "Reset your password",
    html: emailHtml,
  });
}
