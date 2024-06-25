import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { TFAForm } from "./2fa-form";
import { TFAModal } from "./2fa-modal";

const Page = async () => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/email-verification");

  return <TFAModal form={<TFAForm />} totpUri={user?.twoFactorUri ?? ""} />;
};

export default Page;
