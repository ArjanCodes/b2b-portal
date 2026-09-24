import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ChangePassword } from "@/features/account/components/change-password";
import { Onboarding } from "@/features/account/components/onboarding";
import { ProfileInfo } from "@/features/account/components/profile-info";
import { TwoFactorAuth } from "@/features/account/components/two-factor-auth";
import { isActiveOrg } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { organization, session } = await requireOrganization();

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
        {isActiveOrg(organization) && !session.impersonatedBy ? (
          <Onboarding />
        ) : null}
      </div>
    </main>
  );
}
