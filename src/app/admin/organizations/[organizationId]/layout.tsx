import { notFound } from "next/navigation";
import { SidebarOrganization } from "@/components/admin/layout/organization-context";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { getOrganizationById } from "@/features/organizations/db";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  const organization = await getOrganizationById(organizationId);

  if (!organization) {
    notFound();
  }

  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/admin/organizations">
              Organizations
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage>{organization.name}</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>
      <SidebarOrganization
        organization={{ id: organization.id, name: organization.name }}
      />
      {children}
    </div>
  );
}
