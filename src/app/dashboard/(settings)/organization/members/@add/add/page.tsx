import { validateLuciaSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { InviteMemberModal } from "./modal";

export default async function Page() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return <InviteMemberModal />;
}
