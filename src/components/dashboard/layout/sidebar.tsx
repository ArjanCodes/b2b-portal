import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { Armchair, Home, Package2Icon, Store } from "lucide-react";

export const DashboardSidebar = () => {
  const basePath = "/dashboard";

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
            <SidebarLink href={basePath + "/seats"} highlightSublinks>
              <Armchair className="size-4" />
              Assigned seats
            </SidebarLink>
          </SidebarItem>
          <SidebarItem>
            <SidebarLink href={basePath + "/store"} highlightSublinks>
              <Store className="size-4" />
              Store
            </SidebarLink>
          </SidebarItem>
          <SidebarItem>
            <SidebarLink href={basePath + "/orders"} highlightSublinks>
              <Package2Icon className="size-4" />
              Orders
            </SidebarLink>
          </SidebarItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
