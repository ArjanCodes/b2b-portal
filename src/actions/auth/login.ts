"use server";

import { verifyPassword } from "@/lib/auth/password";
import { auth } from "@/lib/authenticator";
import { getUserByEmail } from "@/lib/crud/users";
import { actionClient, ActionError } from "@/lib/safe-action";
import { loginSchema } from "@/validations/auth/login";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const loginAction = actionClient
  .schema(loginSchema)
  .action(async ({ parsedInput: { email, password } }) => {
    const existingUser = await getUserByEmail(email);
    if (!existingUser) {
      throw new ActionError("Incorrect email or password");
    }

    const validPassword = await verifyPassword(
      existingUser.passwordHash,
      password,
    );

    if (!validPassword) {
      throw new ActionError("Incorrect email or password");
    }

    const session = await auth.createSession(
      existingUser.id,
      {
        twoFactorVerified: existingUser.twoFactorEnabled ? false : undefined,
      },
      {
        sessionId: new ObjectId().toString(),
      },
    );

    await auth.updateLastActive(existingUser.id);

    const sessionCookie = auth.createSessionCookie(session.id);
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
