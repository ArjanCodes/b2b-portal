import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiKeySettings } from "@/features/organizations/components/api-key";
import { UpdateOrganizationForm } from "@/features/organizations/components/update-organization-form";
import { isActiveOrg, isOrganizationAdmin } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { user, organization } = await requireOrganization();
  const isAdmin = isOrganizationAdmin(user);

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
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Organization</h1>
      </div>
      <div>
        <Card>
          <CardHeader>
            <CardTitle>Organization Details</CardTitle>
            <CardDescription>
              {isAdmin
                ? "Update your organization details."
                : "View your organization details. Only organization admins can edit these settings."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UpdateOrganizationForm
              name={organization.name}
              readOnly={!isAdmin}
            />
          </CardContent>
        </Card>
      </div>
      {isActiveOrg(organization) && isAdmin ? (
        <div>
          <ApiKeySettings />
        </div>
      ) : null}
    </main>
  );
}
