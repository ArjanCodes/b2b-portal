import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { TwoFactorAuthSettings } from "./2fa/settings";
import { AccountInfo } from "./account-info";
import { ApiKeySettings } from "./api-key/settings";
import { ChangeEmail } from "./change-email";
import { ChangePassword } from "./change-password";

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
      <Tabs defaultValue="account" className="w-full">
        <TabsList className="mb-6 grid w-full grid-cols-3 xl:w-3/5">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="tfa">
            <span className="block max-lg:hidden">
              Two-Factor Authentication
            </span>
            <span className="hidden max-lg:block">2FA</span>
          </TabsTrigger>
          <TabsTrigger value="api-key">API Credentials</TabsTrigger>
        </TabsList>
        <TabsContent value="account">
          <div className="grid gap-6">
            <AccountInfo />
            <ChangeEmail />
            <ChangePassword />
          </div>
        </TabsContent>
        <TabsContent value="tfa">
          <TwoFactorAuthSettings />
        </TabsContent>
        <TabsContent value="api-key">
          <ApiKeySettings />
        </TabsContent>
      </Tabs>
    </main>
  );
};

export default Page;
