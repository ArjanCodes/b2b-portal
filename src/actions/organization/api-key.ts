"use server";

import { generateApiKey } from "@/lib/auth/api-key";
import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";

export const generateApiKeyAction = authActionClient.action(async ({ ctx }) => {
  const { user } = ctx;

  if (!user) {
    throw new ActionError("User not found");
  }

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    throw new ActionError("Organization not found");
  }

  const existingApiKey = organization.apiKey || "";

  if (existingApiKey) {
    throw new ActionError("API key already exists");
  }

  logger.info(`Generating API key for organization ${organization.id}`);

  const apiKey = await generateApiKey(organization.id);

  return {
    appId: organization.appId,
    apiKey,
  };
});

export const regenerateApiKeyAction = authActionClient.action(
  async ({ ctx }) => {
    const { user } = ctx;

    if (!user) {
      throw new ActionError("User not found");
    }

    const organization = await getOrganizationById(user.organizationId);

    if (!organization || !organization.apiKey) {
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

export const deleteApiKeyAction = authActionClient.action(async ({ ctx }) => {
  const { user } = ctx;

  if (!user) {
    throw new ActionError("User not found");
  }

  const organization = await getOrganizationById(user.organizationId);

  if (!organization || !organization.apiKey) {
    throw new ActionError("Organization not found");
  }

  logger.info(`Deleting API key for organization ${organization.id}`);

  await updateOrganizationById(organization.id, {
    apiKey: null,
  });

  revalidatePath("/dashboard/profile");

  return {};
});
