import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { ChangePassword } from "@/features/account/components/change-password";
import { Onboarding } from "@/features/account/components/onboarding";
import { ProfileInfo } from "@/features/account/components/profile-info";
import { TwoFactorAuth } from "@/features/account/components/two-factor-auth";

export default async function Page() {
  const { user, organization, session } = await validateBrowserSession();

  if (!user || !session) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>Settings</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Profile</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Profile</h1>
      </div>

      <div className="grid gap-6">
        <ProfileInfo />
        <TwoFactorAuth />
        <ChangePassword />
        {organization.active && !session.impersonatedBy ? <Onboarding /> : null}
      </div>
    </main>
  );
}
