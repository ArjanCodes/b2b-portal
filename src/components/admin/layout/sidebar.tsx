import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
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
          <SidebarItem>
            <SidebarLink href={`${basePath}/organizations`}>
              <Building className="size-4" />
              Organizations
            </SidebarLink>
          </SidebarItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
