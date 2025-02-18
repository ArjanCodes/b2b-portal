"use server";

import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { updateOrganizationSchema } from "@/validations/organization/update";
import { revalidatePath } from "next/cache";

export const updateOrganizationAction = authActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput: { organizationName }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    logger.info(`Updating organization ${organization.id}`);

    await updateOrganizationById(organizationId, {
      name: organizationName,
    });

    logger.info(`Organization ${organization.id} updated`);

    revalidatePath("/");

    return {
      updatedOrganization: {
        name: organizationName,
      },
    };
  });
