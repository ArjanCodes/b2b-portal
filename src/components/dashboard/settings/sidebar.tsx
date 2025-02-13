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
  Building,
  Package2Icon,
  ReceiptText,
  Settings2Icon,
  SunMoon,
  User2Icon,
  Users2Icon,
} from "lucide-react";

export const SettingsSidebar = () => {
  const basePath = "/dashboard";

  return (
    <SidebarComponent>
      <SidebarHeader>
        <Brand />
      </SidebarHeader>
      <SidebarContent>
        <nav className="grid items-start px-2 text-sm font-medium lg:px-4">
          <SidebarExpandableItem
            icon={<User2Icon className="size-4" />}
            label="Profile"
            href={basePath + "/profile"}
            isActive
          >
            <SidebarItem>
              <SidebarLink href={basePath + "/appearance"}>
                <SunMoon className="size-4" />
                Appearance
              </SidebarLink>
            </SidebarItem>
          </SidebarExpandableItem>
          <SidebarExpandableItem
            icon={<Building className="size-4" />}
            label="Organization"
            href={basePath + "/organization"}
          >
            <SidebarItem>
              <SidebarLink href={basePath + "/organization"}>
                <Settings2Icon className="mr-2 size-4" />
                General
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
            <SidebarItem>
              <SidebarLink href={basePath + "/organization/billing-history"}>
                <Package2Icon className="mr-2 size-4" />
                Billing history
              </SidebarLink>
            </SidebarItem>
          </SidebarExpandableItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
