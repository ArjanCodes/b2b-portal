"use server";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { auth } from "@/lib/authenticator";
import { getUserById, updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { changePasswordSchema } from "@/validations/user/change-password";
import { revalidatePath } from "next/cache";

export const changePasswordAction = authActionClient
  .schema(changePasswordSchema)
  .action(
    async ({
      parsedInput: { currentPassword, newPassword, confirmPassword },
      ctx,
    }) => {
      if (newPassword === currentPassword) {
        throw new ActionError(
          "New password must be different from the current password",
        );
      }

      if (newPassword !== confirmPassword) {
        throw new ActionError("Passwords do not match");
      }

      const {
        user: { id: userId },
      } = ctx;

      const dbUser = await getUserById(userId);

      if (!dbUser) {
        throw new ActionError("User not found");
      }

      const validPassword = await verifyPassword(
        dbUser.passwordHash,
        currentPassword,
      );

      if (!validPassword) {
        throw new ActionError("Current password is incorrect");
      }

      const passwordHash = await hashPassword(newPassword);

      const updatedUser = await updateUserById(userId, {
        passwordHash,
      });

      // Log out user from all devices
      await auth.invalidateUserSessions(userId);

      revalidatePath("/");
      return {
        //  Return the updated user without the password hash and api key
        user: {
          id: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name,
        },
      };
    },
  );
