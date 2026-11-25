"use server";

import { revalidatePath } from "next/cache";
import { updateOrganizationById } from "@/features/organizations/db";
import { generateApiKey } from "@/lib/auth/api-key";
import { logger } from "@/lib/helpers/logger";
import {
  ActionError,
  activeOrganizationAdminActionClient,
} from "@/lib/safe-action";

export const generateApiKeyAction = activeOrganizationAdminActionClient.action(
  async ({ ctx: { organization } }) => {
    if (!organization.appId) {
      throw new ActionError("App ID not found");
    }

    if (organization.apiKey) {
      throw new ActionError("API key already exists");
    }

    logger.info(`Generating API key for organization ${organization.id}`);

    const apiKey = await generateApiKey(organization.id);

    return {
      appId: organization.appId,
      apiKey,
    };
  },
);

export const regenerateApiKeyAction =
  activeOrganizationAdminActionClient.action(
    async ({ ctx: { organization } }) => {
      if (!organization.apiKey) {
        throw new ActionError("Organization not found");
      }

      logger.info(`Regenerating API key for organization ${organization.id}`);
      const apiKey = await generateApiKey(organization.id);

      return {
        appId: organization.appId,
        apiKey,
      };
    },
  );

export const deleteApiKeyAction = activeOrganizationAdminActionClient.action(
  async ({ ctx: { organization } }) => {
    if (!organization.apiKey) {
      throw new ActionError("Organization not found");
    }

    logger.info(`Deleting API key for organization ${organization.id}`);

    await updateOrganizationById(organization.id, {
      apiKey: null,
    });

    revalidatePath("/dashboard/profile");

    return {};
  },
);
