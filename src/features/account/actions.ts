"use server";

import { changeEmail } from "@/features/account/core";
import {
    changeEmailSchema,
    changePasswordSchema,
    twoFactorVerifySchema,
    updateUserSchema,
} from "@/features/account/schema";
import { getUserById, updateUserById } from "@/features/auth/db";
import { createTwoFactorCode, verifyTwoFactorCode } from "@/lib/auth/2fa";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { auth } from "@/lib/authenticator";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const changeEmailAction = authActionClient
  .inputSchema(changeEmailSchema)
  .action(async ({ parsedInput, ctx }) => {
    await changeEmail(ctx.user, parsedInput);

    revalidatePath("/dashboard/profile");
  });

export const changePasswordAction = authActionClient
  .inputSchema(changePasswordSchema)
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

export const twoFactorEnableAction = authActionClient.action(
  async ({ ctx }) => {
    const { user } = ctx;
    if (user.twoFactorEnabled) {
      throw new ActionError(
        "You already have two factor authentication enabled",
      );
    }

    await createTwoFactorCode(user);

    return redirect("/dashboard/profile/2fa");
  },
);

export const twoFactorDisableAction = authActionClient.action(
  async ({ ctx }) => {
    const { user } = ctx;
    if (!user.twoFactorEnabled) {
      throw new ActionError(
        "You do not have two factor authentication enabled",
      );
    }

    await updateUserById(user.id, {
      twoFactorEnabled: false,
      twoFactorSecret: null,
    });

    revalidatePath("/dashboard/profile");
  },
);

export const twoFactorVerifyAction = authActionClient
  .inputSchema(twoFactorVerifySchema)
  .action(async ({ parsedInput: { code }, ctx }) => {
    const { user } = ctx;

    if (user.twoFactorEnabled) {
      throw new ActionError("Two factor authentication already enabled");
    }

    const verified = await verifyTwoFactorCode(user, code);

    if (!verified) {
      throw new ActionError("Invalid code");
    }

    await updateUserById(user.id, {
      twoFactorEnabled: true,
    });

    revalidatePath("/dashboard/profile");
  });

export const updateUserAction = authActionClient
  .inputSchema(updateUserSchema)
  .action(async ({ parsedInput: { name }, ctx }) => {
    const { user } = ctx;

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
