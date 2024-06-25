import {
  createTwoFactorCode,
  validateSession,
  verifyTwoFactorCode,
} from "@/lib/auth";
import { lucia } from "@/lib/lucia";
import prisma from "@/lib/prisma";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

interface ActionResult {
  error: string;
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
