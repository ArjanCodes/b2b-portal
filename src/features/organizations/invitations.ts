import { config } from "@/config";
import OrganizationInviteMail from "@/emails/organization-invite";
import { searchInvitations } from "@/features/organizations/db";
import { generateInvitation } from "@/lib/auth/invitation";
import { searchUsers } from "@/features/auth/db";
import { logger } from "@/lib/helpers/logger";
import { ActionError } from "@/lib/safe-action";
import { sendMail } from "@/lib/integrations/scaleway";
import { render } from "@react-email/components";

export interface CreateInvitationParams {
  organizationId: string;
  organizationName: string;
  email: string;
  name: string;
  role?: "ADMIN" | "USER";
}

/**
 * Creates and sends an invitation for a user to join an organization.
 * This function handles all validation checks and email sending.
 *
 * @throws {ActionError} If user already exists, invitation already exists, or validation fails
 * @returns The created invitation object
 */
export async function createAndSendInvitation(params: CreateInvitationParams) {
  const { organizationId, organizationName, email, name, role } = params;

  // Check if user already exists
  const existingUsers = await searchUsers({
    email,
  });

  if (existingUsers.length > 0) {
    logger.error(`User already exists for ${email}`);
    throw new ActionError("A user with this email already exists.");
  }

  // Check if invitation already exists
  const existingInvitations = await searchInvitations({
    organizationId,
    email,
  });

  if (existingInvitations.length > 0) {
    logger.error(
      `Invitation already exists for ${email} in organization ${organizationId}`,
    );
    throw new ActionError("Invitation already exists");
  }

  // Generate invitation
  const invitation = await generateInvitation({
    organizationId,
    email,
    name,
    role: role || "ADMIN",
  });

  logger.info(
    `Invitation generated for ${email} in organization ${organizationId}`,
  );

  // Render and send email
  const emailHtml = await render(
    OrganizationInviteMail({
      organizationName,
      invitationCode: invitation.code,
      inviteeName: invitation.name || "",
      invitationUrl: `${config.url}/auth/accept-invitation?email=${encodeURIComponent(
        invitation.email,
      )}&code=${invitation.code}`,
    }),
  );

  await sendMail({
    to: invitation.email,
    subject: "Invitation to join organization",
    html: emailHtml,
  });

  logger.info(`Invitation sent to ${invitation.email}`);

  return invitation;
}
