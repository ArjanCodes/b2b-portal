import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ChangeEmailModal } from "./modal";

const Page = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return (
    <ChangeEmailModal email={user.email} tfaEnabled={user.twoFactorEnabled} />
  );
};

export default Page;
