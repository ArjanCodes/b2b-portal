"use server";

import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { updateOrganizationSchema } from "./validation";

export const updateOrganizationAction = sysAdminActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, name, stripeCustomerId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const updatedOrganization = await updateOrganizationById(organizationId, {
      name,
      stripeCustomerId,
    });

    revalidatePath("/admin/");

    return {
      organization: updatedOrganization,
    };
  });
