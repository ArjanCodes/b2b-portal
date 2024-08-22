import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarExpandableItem,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import {
  Armchair,
  Building,
  Home,
  ReceiptText,
  Settings,
  ShoppingCart,
  Users2Icon,
} from "lucide-react";

export const Sidebar = () => {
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
            <SidebarLink href={basePath + "/products"}>
              <ShoppingCart className="size-4" />
              Products
            </SidebarLink>
          </SidebarItem>
          <SidebarExpandableItem
            icon={<Building className="size-4" />}
            label="Organization"
            href={basePath + "/organization"}
          >
            <SidebarItem>
              <SidebarLink href={basePath + "/organization/seats"}>
                <Armchair className="mr-2 size-4" />
                Seats
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={basePath + "/organization/billing"}>
                <ReceiptText className="mr-2 size-4" />
                Billing
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={basePath + "/organization/members"}>
                <Users2Icon className="mr-2 size-4" />
                Members
              </SidebarLink>
            </SidebarItem>
          </SidebarExpandableItem>

          <SidebarItem>
            <SidebarLink href={basePath + "/settings"}>
              <Settings className="size-4" />
              Settings
            </SidebarLink>
          </SidebarItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
