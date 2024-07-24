"use server";

import {
    generateApiKey
} from "@/lib/auth";
import { getUserById, updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";


export const generateApiKeyAction = authActionClient.action(async ({ ctx }) => {
  const { userId } = ctx;

  const user = await getUserById(userId);

  if (!user) {
    throw new ActionError("User not found");
  }

  const existingApiKey = user.apiKey || "";

  if (existingApiKey) {
    throw new ActionError("API key already exists");
  }

  const apiKey = await generateApiKey(user.id);

  return {
    appId: user.appId,
    apiKey,
  };
});

export const regenerateApiKeyAction = authActionClient.action(
  async ({ ctx }) => {
    const { userId } = ctx;

    const user = await getUserById(userId);

    if (!user || !user.apiKey) {
      throw new ActionError("User not found");
    }

    const apiKey = await generateApiKey(user.id);

    return {
      appId: user.appId,
      apiKey,
    };
  },
);

export const deleteApiKeyAction = authActionClient.action(async ({ ctx }) => {
  const { userId } = ctx;

  const user = await getUserById(userId);

  if (!user || !user.apiKey) {
    throw new ActionError("User not found");
  }

  await updateUserById(user.id, {
    apiKey: null,
  });

  revalidatePath("/dashboard/settings");

  return {};
});

