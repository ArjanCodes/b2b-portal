import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
        <nav className="grid items-start px-2 text-sm font-medium md:px-4">
          <h3 className="py-2 text-xs font-semibold text-muted-foreground">
            Dashboard
          </h3>
          {mainNavItems.map(({ href, label, icon: Icon, exact }) => (
            <SidebarItem key={href}>
              <SidebarLink href={href} highlightSublinks={!exact}>
                <Icon className="size-4" />
                {label}
              </SidebarLink>
            </SidebarItem>
          ))}
        </nav>
        <div className="my-4" />
        <nav className="grid items-start px-2 text-sm font-medium md:px-4">
          <h3 className="py-2 text-xs font-semibold text-muted-foreground">
            Settings
          </h3>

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
        </nav>
      </SidebarContent>
      <div className="p-4">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-base">API Integration</CardTitle>
            <CardDescription className="text-sm">
              Seamlessly connect your systems with our platform using our
              powerful RESTful API.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm" variant="secondary">
              <Link href="/api/v0/reference" target="_blank" prefetch={false}>
                <SquareArrowOutUpRight className="mr-2 size-4" />
                View API docs
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </SidebarComponent>
  );
};
