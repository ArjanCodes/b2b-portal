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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateBrowserSession } from "@/lib/auth/session";
import { notFound } from "next/navigation";
import { CreateOrganization } from "./create";
import { OrganizationsTable } from "./table";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="grid gap-6">
        <div>
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/admin">Admin</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbPage>Organizations</BreadcrumbPage>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Organizations</CardTitle>
            <CardDescription>
              You can view and manage organizations here. By clicking on an
              organization, you can view and manage users within that
              organization.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <OrganizationsTable />
          </CardContent>
          <CardFooter>
            <CreateOrganization />
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
