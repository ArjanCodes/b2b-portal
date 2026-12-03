import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarExpandableItem,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { mainNavItems, organizationNav, profileNavItem } from "./nav-items";

export const DashboardSidebar = () => {
  return (
    <SidebarComponent className="w-[280px]">
      <SidebarHeader>
        <Brand />
      </SidebarHeader>
      <SidebarContent>
        <nav
          aria-labelledby="sidebar-dashboard"
          className="grid items-start px-2 text-sm font-medium md:px-4"
        >
          <h3
            id="sidebar-dashboard"
            className="py-2 text-xs font-semibold text-muted-foreground"
          >
            Dashboard
          </h3>
          <ul className="grid items-start">
            {mainNavItems.map(({ href, label, icon: Icon, exact }) => (
              <SidebarItem key={href}>
                <SidebarLink href={href} highlightSublinks={!exact}>
                  <Icon className="size-4" />
                  {label}
                </SidebarLink>
              </SidebarItem>
            ))}
          </ul>
        </nav>
        <div className="my-4" />
        <nav
          aria-labelledby="sidebar-settings"
          className="grid items-start px-2 text-sm font-medium md:px-4"
        >
          <h3
            id="sidebar-settings"
            className="py-2 text-xs font-semibold text-muted-foreground"
          >
            Settings
          </h3>
          <ul className="grid items-start">
            <SidebarItem>
              <SidebarLink href={profileNavItem.href}>
                <profileNavItem.icon className="size-4" />
                {profileNavItem.label}
              </SidebarLink>
            </SidebarItem>
            <SidebarExpandableItem
              icon={<organizationNav.icon className="size-4" />}
              label={organizationNav.label}
              href={organizationNav.href}
            >
              {organizationNav.items.map(({ href, label, icon: Icon }) => (
                <SidebarItem key={href}>
                  <SidebarLink href={href}>
                    <Icon className="mr-2 size-4" />
                    {label}
                  </SidebarLink>
                </SidebarItem>
              ))}
            </SidebarExpandableItem>
          </ul>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
