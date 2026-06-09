import { redirect } from "next/navigation";
import { validateBrowserSession } from "@/lib/auth/session";
import { ChangeEmailModal } from "./modal";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!user || !session) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  return (
    <ChangeEmailModal email={user.email} tfaEnabled={user.twoFactorEnabled} />
  );
}
