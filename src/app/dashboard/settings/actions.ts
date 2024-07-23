"use server";

import {
  createTwoFactorCode,
  generateApiKey,
  validateLuciaSession,
} from "@/lib/auth";
import { getUserById, updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { updateUserSchema } from "./validation";

export const twoFactorEnableAction = authActionClient.action(async () => {
  const { user, session } = await validateLuciaSession();
  if (!session || !user || user?.twoFactorEnabled) {
    throw new ActionError("You already have two factor authentication enabled");
  }

  await createTwoFactorCode(user);

  return redirect("/dashboard/settings/2fa");
});

export const twoFactorDisableAction = authActionClient.action(async () => {
  const { user, session } = await validateLuciaSession();
  if (!session || !user || !user.twoFactorEnabled) {
    throw new ActionError("You do not have two factor authentication enabled");
  }

  await updateUserById(user.id, {
    twoFactorEnabled: false,
    twoFactorSecret: null,
  });

  revalidatePath("/dashboard/settings");
});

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

export const updateUserAction = authActionClient
  .schema(updateUserSchema)
  .action(async ({ parsedInput: { name, email } }) => {
    const { user, session } = await validateLuciaSession();
    if (!session || !user) {
      throw new ActionError("Unauthorized");
    }

    const updatedUser = await updateUserById(user.id, {
      name,
      email,
    });

    revalidatePath("/");

    return {
      updatedUser,
    };
  });
