"use server";

import { config } from "@/config";
import ExistingCustomerInviteMail from "@/emails/existing-customer-invite";
import { generateNewAccountResetToken } from "@/lib/auth/password-reset";
import { searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import { sendPasswordResetSchema } from "@/validations/admin/send-password-reset";
import { render } from "@react-email/components";

export const sendPasswordResetAction = sysAdminActionClient
  .schema(sendPasswordResetSchema)
  .action(async ({ parsedInput }) => {
    const { organizationIds } = parsedInput;
    for (const organizationId of organizationIds) {
      const users = await searchUsers(
        {
          organizationId,
          role: "ADMIN",
        },
        { take: 1 },
      );

      const user = users[0];

      if (!user) {
        logger.error(`User not found for organization: ${organizationId}`);
        throw new ActionError("User not found");
      }

      logger.info(`Generating password reset token for user: ${user.id}`);
      const passwordResetToken = await generateNewAccountResetToken(user.id);

      const emailHtml = await render(
        ExistingCustomerInviteMail({
          resetPasswordUrl: `${config.url}/auth/activate-account/${passwordResetToken}`,
        }),
      );

      await sendReactEmail({
        to: user.email,
        subject: "Join ArjanCodes Business",
        html: emailHtml,
      });
    }
  });
