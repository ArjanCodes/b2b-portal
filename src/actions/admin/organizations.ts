"use server";

import {
  createOrganization,
  deleteOrganization,
  getOrganizationById,
  searchOrganizations,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import {
  addOrganizationSchema,
  deleteOrganizationSchema,
  updateOrganizationSchema,
} from "@/validations/admin/organizations";
import { revalidatePath } from "next/cache";
import { alphabet, generateRandomString } from "oslo/crypto";

/**
 * This action allows a sys admin to create a new organization.
 */

export const createOrganizationAction = sysAdminActionClient
  .schema(addOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { name, stripeCustomerId } = parsedInput;

    const existingOrganizations = await searchOrganizations({
      where: {
        stripeCustomerId,
      },
    });

    if (existingOrganizations.length > 0) {
      throw new ActionError(
        "There is already an organization for this Stripe customer ID",
      );
    }

    const organization = await createOrganization({
      name,
      appId: generateRandomString(32, alphabet("a-z", "A-Z", "0-9")),
      stripeCustomerId,
    });

    logger.info("Organization created", {
      organizationId: organization.id,
      organizationName: organization.name,
    });

    revalidatePath("/admin/");

    return {
      organization,
    };
  });

export const updateOrganizationAction = sysAdminActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const {
      organizationId,
      name,
      stripeCustomerId,
      seatAccessPolicy,
      paymentTermDays,
    } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const updatedOrganization = await updateOrganizationById(organizationId, {
      name,
      stripeCustomerId,
      seatAccessPolicy,
      paymentTermDays,
    });

    logger.info(`Organization updated ${organizationId}`);

    revalidatePath("/admin/");

    return {
      organization: updatedOrganization,
    };
  });

export const deleteOrganizationAction = sysAdminActionClient
  .schema(deleteOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId } = parsedInput;

    const existingOrganization = await getOrganizationById(organizationId);

    if (!existingOrganization) {
      throw new ActionError("Organization not found");
    }

    const users = await searchUsers({
      organizationId,
    });

    if (users.length > 0) {
      throw new ActionError(
        "Cannot delete organization with users. Please delete users first.",
      );
    }

    logger.info("Deleting organization", {
      organizationId,
    });

    const deletedOrganization = await deleteOrganization(organizationId);

    logger.info("Organization deleted", {
      organizationId,
    });

    revalidatePath("/admin/");

    return {
      organization: deletedOrganization,
    };
  });
