"use server";

import { config } from "@/config";
import ExistingCustomerInviteMail from "@/emails/existing-customer-invite";
import { generateNewAccountResetToken } from "@/lib/auth/password-reset";
import { updateOrganizationById } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import { sendPasswordResetSchema } from "@/validations/admin/send-password-reset";
import { render } from "@react-email/components";

export const sendPasswordResetAction = sysAdminActionClient
  .schema(sendPasswordResetSchema)
  .action(async ({ parsedInput }) => {
    const { users } = parsedInput;
    for (const u of users) {
      const users = await searchUsers(
        {
          organizationId: u.organizationId,
          email: u.adminEmail,
          role: "ADMIN",
        },
        { take: 1 },
      );

      const user = users[0];

      if (!user) {
        logger.error(`User not found for organization: ${u.organizationId}`);
        throw new ActionError("User not found");
      }

      logger.info(`Activating organization: ${user.organizationId}`);
      await updateOrganizationById(user.organizationId, {
        active: true,
      });
      logger.info(`Organization activated: ${user.organizationId}`);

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
