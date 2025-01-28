import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarExpandableItem,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchOrganizations } from "@/lib/crud/organizations";
import { Building, Home } from "lucide-react";

export const AdminSidebar = async () => {
  const basePath = "/admin";

  const { user } = await validateBrowserSession();

  if (!user || !user.isSysAdmin) {
    return null;
  }

  const organizations = await searchOrganizations({});

  return (
    <SidebarComponent>
      <SidebarHeader>
        <Brand />
      </SidebarHeader>
      <SidebarContent>
        <nav className="grid items-start px-2 text-sm font-medium lg:px-4">
          <SidebarItem>
            <SidebarLink href={basePath}>
              <Home className="size-4" />
              Home
            </SidebarLink>
          </SidebarItem>
          <SidebarExpandableItem
            icon={<Building className="size-4" />}
            label="Organizations"
            href={basePath + "/organizations"}
            isActive
          >
            {organizations.map((org) => (
              <SidebarItem key={org.id}>
                <SidebarLink href={basePath + "/organizations/" + org.id}>
                  {org.name}
                </SidebarLink>
              </SidebarItem>
            ))}
          </SidebarExpandableItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
