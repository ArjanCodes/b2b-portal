import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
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
import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { ApiKeySettings } from "./api-key/settings";
import { UpdateOrganizationForm } from "./update";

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
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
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
            <CardDescription>Update your organization details</CardDescription>
          </CardHeader>
          <CardContent>
            <UpdateOrganizationForm name={organization.name} />
          </CardContent>
        </Card>
      </div>
      <div>
        <ApiKeySettings />
      </div>
    </main>
  );
}
