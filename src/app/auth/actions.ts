"server-only";

import {
  generateEmailVerificationCode,
  validateRequest,
  verifyVerificationCode,
} from "@/lib/auth";
import { lucia } from "@/lib/lucia";
import prisma from "@/lib/prisma";
import { hash, verify } from "@node-rs/argon2";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

export const SignupFormSchema = z.object({
  organizationName: z.string().min(1).max(255),
  email: z.string().email(),
  password: z.string().min(6).max(255),
  name: z.string().min(1).max(255),
});

export const LoginFormSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(255),
});

interface ActionResult {
  error: string;
}

export async function signup(
  _: any,
  formData: FormData
): Promise<ActionResult> {
  "use server";
  const email = formData.get("email");
  const password = formData.get("password");
  const organizationName = formData.get("organizationName");
  const name = formData.get("name");

  const input = SignupFormSchema.safeParse({
    email,
    password,
    organizationName,
    name,
  });

  if (!input.success) {
    console.error(input.error);
    return {
      error: "Invalid input",
    };
  }

  const passwordHash = await hash(input.data.password, {
    // recommended minimum parameters
    memoryCost: 19456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });

  try {
    const existingUser = await prisma.user.findUnique({
      where: {
        email: input.data.email.toLowerCase(),
      },
    });
    if (existingUser) {
      return {
        error: "Email already exists",
      };
    }
  } catch (error) {
    console.error(error);
    return {
      error: "An error occurred",
    };
  }

  try {
    console.log("Creating organization");
    const organization = await prisma.organization.create({
      data: {
        name: input.data.organizationName,
      },
    });

    console.log("Creating user");

    const user = await prisma.user.create({
      data: {
        email: input.data.email.toLowerCase(),
        organization_id: organization.id,
        name: input.data.name,
        password_hash: passwordHash,
        email_verified: false,
      },
    });

    const verificationCode = await generateEmailVerificationCode(
      user.id,
      user.email
    );
    // TODO: Send email with verification code
    console.log("Verification code:", verificationCode);

    const session = await lucia.createSession(
      user.id,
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
    return redirect("/");
  } catch (error) {
    console.error(error);
    return {
      error: "An error occurred",
    };
  }
}

export async function login(_: any, formData: FormData): Promise<ActionResult> {
  "use server";
  const email = formData.get("email");
  const password = formData.get("password");

  const input = LoginFormSchema.safeParse({
    email,
    password,
  });

  if (!input.success) {
    return {
      error: "Invalid input",
    };
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      email: input.data.email.toLowerCase(),
    },
  });
  if (!existingUser) {
    // NOTE:
    // Returning immediately allows malicious actors to figure out valid usernames from response times,
    // allowing them to only focus on guessing passwords in brute-force attacks.
    // As a preventive measure, you may want to hash passwords even for invalid usernames.
    // However, valid usernames can be already be revealed with the signup page among other methods.
    // It will also be much more resource intensive.
    // Since protecting against this is non-trivial,
    // it is crucial your implementation is protected against brute-force attacks with login throttling etc.
    // If usernames are public, you may outright tell the user that the email is invalid.

    return {
      error: "Incorrect email or password",
    };
  }

  const validPassword = await verify(
    existingUser.password_hash,
    input.data.password,
    {
      memoryCost: 19456,
      timeCost: 2,
      outputLen: 32,
      parallelism: 1,
    }
  );
  if (!validPassword) {
    return {
      error: "Incorrect email or password",
    };
  }

  const session = await lucia.createSession(existingUser.id, {});
  const sessionCookie = lucia.createSessionCookie(session.id);
  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes
  );
  return redirect("/");
}

export async function logout(): Promise<ActionResult> {
  "use server";
  const { session } = await validateRequest();
  if (!session) {
    return {
      error: "Unauthorized",
    };
  }

  await lucia.invalidateSession(session.id);

  const sessionCookie = lucia.createBlankSessionCookie();
  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes
  );
  return redirect("/auth/login");
}

export async function verifyEmail(
  _: any,
  formData: FormData
): Promise<ActionResult> {
  "use server";
  const { user } = await validateRequest();

  if (!user) {
    return {
      error: "Unauthorized",
    };
  }

  const code = formData.get("code");
  if (typeof code !== "string") {
    return {
      error: "Invalid input",
    };
  }

  const validCode = await verifyVerificationCode(user, code);
  if (!validCode) {
    return {
      error: "Invalid input",
    };
  }

  await lucia.invalidateUserSessions(user.id);
  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      email_verified: true,
    },
  });

  const session = await lucia.createSession(user.id, {});
  const sessionCookie = lucia.createSessionCookie(session.id);
  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes
  );

  return redirect("/");
}
