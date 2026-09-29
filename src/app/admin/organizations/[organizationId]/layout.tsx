import { notFound } from "next/navigation";
import { SidebarOrganization } from "@/components/admin/layout/organization-context";
import { AdminPage } from "@/components/admin/page";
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
    <AdminPage className="gap-4">
      <Breadcrumb className="text-[13px]">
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
    </AdminPage>
  );
}
