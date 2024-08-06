import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { TwoFactorAuthSettings } from "./2fa/settings";
import { ChangePassword } from "./change-password";
import { ProfileInfo } from "./profile-info";

const Page = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Settings</h1>
      </div>

      <div className="grid gap-6">
        <ProfileInfo />
        <TwoFactorAuthSettings />
        <ChangePassword />
      </div>
    </main>
  );
};

export default Page;
