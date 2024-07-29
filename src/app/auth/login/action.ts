"use server";

import { verifyPassword } from "@/lib/auth";
import { getUserByEmail } from "@/lib/crud/users";
import { lucia } from "@/lib/lucia";
import { actionClient } from "@/lib/safe-action";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { loginSchema } from "./validation";

export const loginAction = actionClient
  .schema(loginSchema)
  .action(async ({ parsedInput: { email, password } }) => {
    const existingUser = await getUserByEmail(email);
    if (!existingUser) {
      return {
        error: "Incorrect email or password",
      };
    }

    const validPassword = await verifyPassword(
      existingUser.passwordHash,
      password,
    );

    if (!validPassword) {
      return {
        error: "Incorrect email or password",
      };
    }

    const session = await lucia.createSession(
      existingUser.id,
      {
        twoFactorVerified: existingUser.twoFactorEnabled ? false : undefined,
      },
      {
        sessionId: new ObjectId().toString(),
      },
    );
    const sessionCookie = lucia.createSessionCookie(session.id);
    cookies().set(
      sessionCookie.name,
      sessionCookie.value,
      sessionCookie.attributes,
    );

    if (existingUser.twoFactorEnabled && !session.twoFactorVerified) {
      return redirect("/auth/login/2fa");
    }

    return redirect("/dashboard");
  });
