"use server";
import { auth } from "@/lib/authenticator";
import { authActionClient } from "@/lib/safe-action";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const logoutAction = authActionClient.action(async ({ ctx }) => {
  const session = ctx.session;
  if (!session) {
    return {
      error: "Unauthorized",
    };
  }

  await auth.invalidateSession(session.id);

  const sessionCookie = auth.createBlankSessionCookie();
  cookies().set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );
  return redirect("/auth/login");
});
