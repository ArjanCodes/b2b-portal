import {
  PageHeader,
  SettingsSection,
  SettingsSections,
} from "@/components/dashboard/page-section";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ApiKeySettings } from "@/features/organizations/components/api-key";
import { UpdateOrganizationForm } from "@/features/organizations/components/update-organization-form";
import { isActiveOrg } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { organization } = await requireOrganization();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>Settings</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Organization</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <PageHeader title="Organization" />
      <SettingsSections>
        <SettingsSection
          title="Organization Details"
          description="Update your organization details."
        >
          <UpdateOrganizationForm name={organization.name} />
        </SettingsSection>
        {isActiveOrg(organization) ? <ApiKeySettings /> : null}
      </SettingsSections>
    </main>
  );
}
