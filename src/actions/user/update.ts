"use server";

import { validateBrowserSession } from "@/lib/auth/session";
import { updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { updateUserSchema } from "@/validations/user/update";
import { revalidatePath } from "next/cache";

export const updateUserAction = authActionClient
  .schema(updateUserSchema)
  .action(async ({ parsedInput: { name } }) => {
    const { user, session } = await validateBrowserSession();
    if (!session || !user) {
      throw new ActionError("Unauthorized");
    }

    const updatedUser = await updateUserById(user.id, {
      name,
    });

    revalidatePath("/dashboard/profile");
    return {
      user: {
        name: updatedUser.name,
      },
    };
  });
