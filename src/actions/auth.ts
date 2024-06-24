import { config } from "@/config";
import {
  createPasswordResetToken,
  createTwoFactorCode,
  generateEmailVerificationCode,
  validateSession,
  verifyTwoFactorCode,
  verifyVerificationCode,
} from "@/lib/auth";
import { lucia } from "@/lib/lucia";
import prisma from "@/lib/prisma";
import { hash, verify } from "@node-rs/argon2";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isWithinExpirationDate } from "oslo";
import { sha256 } from "oslo/crypto";
import { encodeHex } from "oslo/encoding";
import { z } from "zod";

const SignupFormSchema = z.object({
  organizationName: z.string().min(1).max(255),
  email: z.string().email(),
  password: z.string().min(6).max(255),
  name: z.string().min(1).max(255),
});

const LoginFormSchema = z.object({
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
      organizationId: organization.id,
      name: input.data.name,
      passwordHash: passwordHash,
      emailVerified: false,
      twoFactorSecret: null,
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
  return redirect("/dashboard");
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
    existingUser.passwordHash,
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
}

export async function logout(): Promise<ActionResult> {
  "use server";
  const { session } = await validateSession();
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
  const { user } = await validateSession();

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
      emailVerified: true,
    },
  });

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

  return redirect("/dashboard");
}

export async function requestResetPassword(
  _: any,
  formData: FormData
): Promise<ActionResult> {
  "use server";
  const email = formData.get("email");

  if (typeof email !== "string") {
    return {
      error: "Invalid input",
    };
  }

  const user = await prisma.user.findUnique({
    where: {
      email: email.toLowerCase(),
    },
  });

  if (!user) {
    return {
      error: "Invalid input",
    };
  }

  const verificationCode = await createPasswordResetToken(user.id);
  const verificationLink =
    config.app + "/auth/reset-password/" + verificationCode;
  console.log("Verification link:", verificationLink);

  return {
    error: "",
  };
}

export async function verifyResetPassword(
  _: any,
  formData: FormData
): Promise<ActionResult> {
  "use server";
  const password = formData.get("password");

  if (typeof password !== "string") {
    return {
      error: "Invalid input",
    };
  }

  const confirmationPassword = formData.get("confirmPassword");

  if (typeof confirmationPassword !== "string") {
    return {
      error: "Invalid input",
    };
  }

  if (password !== confirmationPassword) {
    return {
      error: "Passwords do not match",
    };
  }

  const verificationToken = formData.get("token");

  if (typeof verificationToken !== "string") {
    return {
      error: "Invalid input",
    };
  }

  const tokenHash = encodeHex(
    await sha256(new TextEncoder().encode(verificationToken))
  );
  const token = await prisma.passwordResetToken.findFirst({
    where: {
      tokenHash: tokenHash,
    },
  });

  if (token) {
    await prisma.passwordResetToken.delete({
      where: {
        id: token.id,
        tokenHash: tokenHash,
      },
    });
  }

  if (!token || !isWithinExpirationDate(token.expiresAt)) {
    return {
      error: "Invalid or expired token",
    };
  }

  await lucia.invalidateUserSessions(token.userId);
  const passwordHash = await hash(password, {
    // recommended minimum parameters
    memoryCost: 19456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });

  await prisma.user.update({
    where: {
      id: token.userId,
    },
    data: {
      passwordHash: passwordHash,
    },
  });

  const session = await lucia.createSession(
    token.userId,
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
}

export async function enableTwoFactorAuth(): Promise<ActionResult> {
  "use server";
  const { user, session } = await validateSession();
  if (!session || !user || user.twoFactorEnabled) {
    return {
      error: "Unauthorized",
    };
  }

  await createTwoFactorCode(user);

  return redirect("/dashboard/settings/2fa");
}

export async function verifyTwoFactorAuth(
  _: any,
  formData: FormData
): Promise<ActionResult> {
  "use server";
  const { user, session } = await validateSession();
  if (!session || !user || !user.twoFactorEnabled || user.twoFactorVerified) {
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

  const verified = await verifyTwoFactorCode(user, code);

  if (!verified) {
    return {
      error: "Invalid input",
    };
  }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      twoFactorVerified: true,
    },
  });

  return redirect("/dashboard/settings");
}

export async function disableTwoFactorAuth(): Promise<ActionResult> {
  "use server";
  const { user, session } = await validateSession();
  if (!session || !user || !user.twoFactorEnabled || !user.twoFactorVerified) {
    return {
      error: "Unauthorized",
    };
  }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      twoFactorVerified: false,
      twoFactorEnabled: false,
      twoFactorSecret: null,
    },
  });

  return redirect("/dashboard/settings");
}
