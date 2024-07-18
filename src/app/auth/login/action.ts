"use server";

import { getUserByEmail } from "@/lib/crud/users";
import { lucia } from "@/lib/lucia";
import { actionClient } from "@/lib/safe-action";
import { verify } from "@node-rs/argon2";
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

    const validPassword = await verify(existingUser.passwordHash, password, {
      memoryCost: 19456,
      timeCost: 2,
      outputLen: 32,
      parallelism: 1,
    });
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
      // TODO: Not sure about this flow, revisit later

      return redirect("/auth/login/2fa");
    }

    return redirect("/dashboard");
  });
