"use server";

import { revalidatePath } from "next/cache";
import { render } from "react-email";
import { config } from "@/config";
import ExistingCustomerInviteMail from "@/emails/existing-customer-invite";
import {
  deleteUserWithSessions,
  getUserByEmail,
  getUserById,
  updateUserById,
} from "@/features/auth/db";
import { sendPasswordResetLink } from "@/features/auth/password-reset-mail";
import { deleteCustomer } from "@/features/billing/stripe";
import { recordEvent } from "@/features/events/core";
import {
  type CurrencyLock,
  findCurrencyLock,
  findCurrencySwitchBlocker,
  getAndValidateAdminUser,
  otherCurrency,
  provisionOrganization,
  sendActivationEmail,
  updateStripeCustomer,
} from "@/features/organizations/core";
import {
  deleteInvitationById,
  deleteOrganization,
  getInvitationByEmail,
  getInvitationById,
  getOrganizationById,
  getOrganizationByStripeCustomerId,
  updateInvitationById,
  updateOrganizationById,
} from "@/features/organizations/db";
import { createAndSendInvitation } from "@/features/organizations/invitations";
import {
  addOrganizationSchema,
  adminCurrencySwitchBlockerSchema,
  adminReinviteUserSchema,
  adminSendPasswordResetLinkSchema,
  adminSetOrganizationCurrencySchema,
  adminUpdateOrganizationSchema,
  adminUpdateUserSchema,
  createUserSchema,
  deleteOrganizationSchema,
  deleteUserSchema,
  sendPasswordResetSchema,
  updateOrganizationStatusSchema,
} from "@/features/organizations/schema";
import { transitionOrganizationStatus } from "@/features/organizations/status";
import { getSeatsByOrganization } from "@/features/seats/db";
import { randomToken } from "@/lib/auth/crypto";
import { hashPassword } from "@/lib/auth/password";
import { generateNewAccountResetToken } from "@/lib/auth/password-reset";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";

/**
 * This action allows a sys admin to create a new organization.
 */
export const createOrganizationAction = sysAdminActionClient
  .inputSchema(addOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { name, contactPerson, billingEmail, currency } = parsedInput;

    if (parsedInput.stripeCustomerId) {
      const existingOrganization = await getOrganizationByStripeCustomerId(
        parsedInput.stripeCustomerId,
      );

      if (existingOrganization) {
        throw new ActionError(
          "There is already an organization for this Stripe customer ID",
        );
      }
    }

    const { organization } = await provisionOrganization({
      stripeCustomer: parsedInput.stripeCustomerId
        ? { existingId: parsedInput.stripeCustomerId }
        : { create: { email: billingEmail || contactPerson.email, name } },
      organization: {
        name,
        billingEmail: billingEmail || contactPerson.email,
        currency,
        billingAddress: {
          line1: "",
          line2: "",
          city: "",
          state: "",
          postalCode: "",
          country: "",
        },
        taxId: "",
      },
      adminUser: {
        email: contactPerson.email,
        role: "ADMIN",
        name: contactPerson.name,
        passwordHash: await hashPassword(randomToken()),
        emailVerified: true,
      },
    });

    revalidatePath("/admin", "layout");

    return {
      organization,
    };
  });

export const adminUpdateOrganizationAction = sysAdminActionClient
  .inputSchema(adminUpdateOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const {
      organizationId,
      name,
      billingEmail,
      stripeCustomerId,
      seatAccessPolicy,
      invoiceFinalizationPolicy,
      currency,
      paymentTermDays,
      billingAddress,
      taxId,
      discountPercentage,
      notes,
    } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    if (currency !== organization.currency) {
      const blocker = await findCurrencySwitchBlocker(
        stripeCustomerId,
        organization.currency,
        currency,
      );

      if (blocker) {
        throw new ActionError(blocker);
      }
    }

    // Update organization in database
    // Billing email, address and tax ID are updated via Stripe customer update webhook
    // to keep data in sync
    logger.info(`Updating organization ${organizationId}`);
    const updatedOrganization = await updateOrganizationById(organizationId, {
      name,
      stripeCustomerId,
      seatAccessPolicy,
      invoiceFinalizationPolicy,
      currency,
      paymentTermDays,
      discountPercentage,
      notes,
    });
    logger.info(`Updated organization ${organizationId}`);

    // Update Stripe customer information
    await updateStripeCustomer(
      {
        stripeCustomerId,
        taxId: organization.taxId,
      },
      {
        name,
        billingEmail,
        billingAddress,
        taxId,
      },
    );

    logger.info(`Organization updated ${organizationId}`);

    revalidatePath("/admin", "layout");

    return {
      organization: updatedOrganization,
    };
  });

export const adminSetOrganizationCurrencyAction = sysAdminActionClient
  .inputSchema(adminSetOrganizationCurrencySchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, currency } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    if (currency !== organization.currency && organization.stripeCustomerId) {
      const blocker = await findCurrencySwitchBlocker(
        organization.stripeCustomerId,
        organization.currency,
        currency,
      );

      if (blocker) {
        throw new ActionError(blocker);
      }
    }

    logger.info(
      `Setting organization ${organizationId} currency from ${organization.currency} to ${currency}`,
    );
    await updateOrganizationById(organizationId, { currency });
    logger.info(`Set organization ${organizationId} currency to ${currency}`);

    revalidatePath("/admin", "layout");

    return { currency };
  });

export const adminCurrencySwitchBlockerAction = sysAdminActionClient
  .inputSchema(adminCurrencySwitchBlockerSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const { currency, stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      return { currency, lock: null };
    }

    const lock = await findCurrencyLock(
      stripeCustomerId,
      currency,
      otherCurrency(currency),
    );

    return {
      currency,
      lock: lock
        ? { kind: lock.kind, url: currencyLockUrl(lock, stripeCustomerId) }
        : null,
    };
  });

function currencyLockUrl(lock: CurrencyLock, stripeCustomerId: string) {
  switch (lock.kind) {
    case "quote":
      return stripeDashboardUrl("quotes", lock.id);
    case "invoice":
      return stripeDashboardUrl("invoices", lock.id);
    case "invoiceItem":
      return stripeDashboardUrl("customers", stripeCustomerId);
  }
}

export const updateOrganizationStatusAction = sysAdminActionClient
  .inputSchema(updateOrganizationStatusSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { organizationId, action } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const adminUser = await getAndValidateAdminUser(organizationId);

    const { status, sendsActivationEmail } = transitionOrganizationStatus(
      organization.status,
      action,
    );

    logger.info(
      `Changing organization ${organizationId} status from ${organization.status} to ${status}`,
    );
    await updateOrganizationById(organizationId, { status });

    if (action === "activate") {
      await recordEvent({
        organizationId,
        actorUserId: ctx.user.id,
        dedupeKey: `organization_approved:${organizationId}`,
        payload: {
          type: "organization_approved",
          organizationName: organization.name,
        },
      });
    }

    if (sendsActivationEmail) {
      await sendActivationEmail(adminUser);
    }

    revalidatePath("/admin", "layout");

    return { status };
  });

export const deleteOrganizationAction = sysAdminActionClient
  .inputSchema(deleteOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId } = parsedInput;

    const existingOrganization = await getOrganizationById(organizationId);

    if (!existingOrganization) {
      throw new ActionError("Organization not found");
    }

    const seats = await getSeatsByOrganization(organizationId);

    if (seats.length > 0) {
      throw new ActionError("Cannot delete organization with existing seats.");
    }

    if (existingOrganization.stripeCustomerId) {
      await deleteCustomer(existingOrganization.stripeCustomerId);
      logger.info(
        `Stripe customer ${existingOrganization.stripeCustomerId} deleted for organization ${organizationId}`,
      );
    }

    logger.info(`Deleting organization ${organizationId}`);

    const deletedOrganization = await deleteOrganization(organizationId);

    logger.info(`Organization deleted ${organizationId}`);

    revalidatePath("/admin", "layout");

    return {
      organization: deletedOrganization,
    };
  });

export const createUserAction = sysAdminActionClient
  .inputSchema(createUserSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, role, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const invitation = await createAndSendInvitation({
      organizationId,
      organizationName: organization.name,
      email,
      name,
      role: role || "ADMIN",
    });

    revalidatePath("/dashboard/organization/members");
    revalidatePath(`/admin/organizations/${organizationId}/users`);

    return { invitation };
  });

export const adminReinviteUserAction = sysAdminActionClient
  .inputSchema(adminReinviteUserSchema)
  .action(async ({ parsedInput: { organizationId, email } }) => {
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const invitation = await getInvitationByEmail({ organizationId, email });

    if (!invitation) {
      logger.error(`Invitation not found for ${email}`);
      throw new ActionError("This email is not invited to the organization");
    }

    if (invitation.status === "ACCEPTED") {
      logger.error(`Invitation already accepted for ${email}`);
      throw new ActionError("This email has already accepted the invitation");
    }

    await deleteInvitationById(invitation.id);

    const newInvitation = await createAndSendInvitation({
      organizationId,
      organizationName: organization.name,
      email,
      name: invitation.name || "",
      role: invitation.role || "ADMIN",
    });

    revalidatePath(`/admin/organizations/${organizationId}/users`);

    return { newInvitation };
  });

export const deleteUserAction = sysAdminActionClient
  .inputSchema(deleteUserSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, email } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    // Check invitations in organization
    const existingInvitation = await getInvitationByEmail({
      email,
      organizationId,
    });

    // Email is globally unique on User, so look it up directly and verify it
    // belongs to this organization.
    const userByEmail = await getUserByEmail(email);
    const existingUser =
      userByEmail?.organizationId === organizationId ? userByEmail : null;

    if (!existingUser && !existingInvitation) {
      logger.error(`User not found for ${email}`);
      throw new ActionError("User not found");
    }

    if (existingUser) {
      logger.info(`Deleting user ${existingUser.id}`);
      const userId = existingUser.id;

      const deletedUser = await deleteUserWithSessions(userId);

      logger.info(`User deleted ${userId}`);

      revalidatePath("/dashboard");
      revalidatePath(`/admin/organizations/${organizationId}/users`);

      return { user: deletedUser };
    }

    if (existingInvitation) {
      logger.info(`Deleting invitation ${existingInvitation.id}`);
      const invitationId = existingInvitation.id;

      // Delete invitation
      const deletedInvitation = await deleteInvitationById(invitationId);

      logger.info(`Invitation deleted ${invitationId}`);

      revalidatePath("/dashboard");
      revalidatePath(`/admin/organizations/${organizationId}/users`);

      return { invitation: deletedInvitation };
    }

    revalidatePath("/dashboard");
    revalidatePath(`/admin/organizations/${organizationId}/users`);
    return {};
  });

export const adminSendPasswordResetLinkAction = sysAdminActionClient
  .inputSchema(adminSendPasswordResetLinkSchema)
  .action(async ({ parsedInput: { organizationId, userId } }) => {
    const user = await getUserById(userId);

    if (!user || user.organizationId !== organizationId || user.isSysAdmin) {
      logger.error(`User not found for ${userId} in ${organizationId}`);
      throw new ActionError("User not found");
    }

    await sendPasswordResetLink(user);

    return { success: true };
  });

export const adminUpdateUserAction = sysAdminActionClient
  .inputSchema(adminUpdateUserSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, kind, id, name, email } = parsedInput;

    const revalidate = () => {
      revalidatePath(`/admin/organizations/${organizationId}/users`);
      revalidatePath("/dashboard/organization/members");
    };

    if (kind === "user") {
      const user = await getUserById(id);

      if (!user || user.organizationId !== organizationId || user.isSysAdmin) {
        logger.error(`User not found for ${id} in ${organizationId}`);
        throw new ActionError("User not found");
      }

      if (email !== user.email) {
        const existingUser = await getUserByEmail(email);

        if (existingUser && existingUser.id !== user.id) {
          throw new ActionError("A user with this email already exists");
        }
      }

      await updateUserById(user.id, { name, email });

      revalidate();

      return { invitationResent: false };
    }

    const invitation = await getInvitationById(id);

    if (
      !invitation ||
      invitation.organizationId !== organizationId ||
      invitation.status === "ACCEPTED"
    ) {
      logger.error(`Invitation not found for ${id} in ${organizationId}`);
      throw new ActionError("Invitation not found");
    }

    if (email === invitation.email) {
      await updateInvitationById(invitation.id, { name });

      revalidate();

      return { invitationResent: false };
    }

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    await createAndSendInvitation({
      organizationId,
      organizationName: organization.name,
      email,
      name,
      role: invitation.role,
    });

    await deleteInvitationById(invitation.id);

    revalidate();

    return { invitationResent: true };
  });

export const sendPasswordResetAction = sysAdminActionClient
  .inputSchema(sendPasswordResetSchema)
  .action(async ({ parsedInput }) => {
    const { users } = parsedInput;
    for (const u of users) {
      // Email is globally unique on User; verify the match is this org's admin
      // so the semantics of the old org+email+role filter are preserved.
      const candidate = await getUserByEmail(u.adminEmail);
      const user =
        candidate?.organizationId === u.organizationId &&
        candidate.role === "ADMIN"
          ? candidate
          : null;

      if (!user) {
        logger.error(`User not found for organization: ${u.organizationId}`);
        throw new ActionError("User not found");
      }

      logger.info(`Activating organization: ${user.organizationId}`);
      await updateOrganizationById(user.organizationId, {
        status: "ACTIVE",
      });
      logger.info(`Organization activated: ${user.organizationId}`);

      logger.info(`Generating password reset token for user: ${user.id}`);
      const passwordResetToken = await generateNewAccountResetToken(user.id);

      const emailHtml = await render(
        ExistingCustomerInviteMail({
          resetPasswordUrl: `${config.url}/auth/activate-account/${passwordResetToken}`,
        }),
      );

      await sendMail({
        to: user.email,
        subject: "Join ArjanCodes Business",
        html: emailHtml,
      });
    }
  });
