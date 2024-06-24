"use server";

import { lucia } from "@/lib/lucia";
import prisma from "@/lib/prisma";
import { verify } from "@node-rs/argon2";
import { ObjectId } from "bson";
import { createSafeActionClient } from "next-safe-action";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zfd } from "zod-form-data";

const actionClient = createSafeActionClient();

const schema = zfd.formData({
  email: zfd.text(z.string().email()),
  password: zfd.text(z.string().min(6).max(255)),
});

export const loginAction = actionClient
  .schema(schema)
  .action(async ({ parsedInput: { email, password } }) => {
    try {
      const existingUser = await prisma.user.findUnique({
        where: {
          email: email.toLowerCase(),
        },
      });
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
        {},
        {
          sessionId: new ObjectId().toString(),
        }
      );
      const sessionCookie = lucia.createSessionCookie(session.id);
      cookies().set(
        sessionCookie.name,
        sessionCookie.value,
        sessionCookie.attributes
      );
      return redirect("/dashboard");
    } catch (error) {
      if (error instanceof Error) console.error(error.message);
      console.error(error);

      return {
        error: "An error occurred while logging in. Please try again later.",
      };
    }
  });
