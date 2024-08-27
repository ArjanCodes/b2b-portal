import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { TFAModal } from "./2fa-modal";

export default async function Page() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return <TFAModal totpUri={user?.twoFactorUri ?? ""} />;
}
