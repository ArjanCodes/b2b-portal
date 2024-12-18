import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { ChangeEmailModal } from "./modal";

export default async function Page() {
  const { user, organization } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!organization?.active) {
    redirect("/auth/in-review");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return (
    <ChangeEmailModal email={user.email} tfaEnabled={user.twoFactorEnabled} />
  );
}
