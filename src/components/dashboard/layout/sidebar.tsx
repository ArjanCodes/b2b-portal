import {
  BookOpenText,
  Building,
  FileTextIcon,
  GraduationCap,
  Home,
  Package2Icon,
  ReceiptText,
  Settings2Icon,
  SquareArrowOutUpRight,
  User2,
  Users2Icon,
} from "lucide-react";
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

export const DashboardSidebar = () => {
  const basePath = "/dashboard";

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
          <SidebarItem>
            <SidebarLink href={basePath}>
              <Home className="size-4" />
              Home
            </SidebarLink>
          </SidebarItem>

          <SidebarItem>
            <SidebarLink href={`${basePath}/courses`} highlightSublinks>
              <BookOpenText className="size-4" />
              Courses
            </SidebarLink>
          </SidebarItem>
          <SidebarItem>
            <SidebarLink href={`${basePath}/learners`} highlightSublinks>
              <GraduationCap className="size-4" />
              Learners
            </SidebarLink>
          </SidebarItem>
        </nav>
        <div className="my-4" />
        <nav className="grid items-start px-2 text-sm font-medium md:px-4">
          <h3 className="py-2 text-xs font-semibold text-muted-foreground">
            Settings
          </h3>

          <SidebarItem>
            <SidebarLink href={`${basePath}/profile`}>
              <User2 className="size-4" />
              Profile
            </SidebarLink>
          </SidebarItem>
          <SidebarExpandableItem
            icon={<Building className="size-4" />}
            label="Organization"
            href={`${basePath}/organization`}
          >
            <SidebarItem>
              <SidebarLink href={`${basePath}/organization`}>
                <Settings2Icon className="mr-2 size-4" />
                General
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={`${basePath}/organization/billing`}>
                <ReceiptText className="mr-2 size-4" />
                Billing
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={`${basePath}/organization/members`}>
                <Users2Icon className="mr-2 size-4" />
                Members
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={`${basePath}/organization/billing-history`}>
                <Package2Icon className="mr-2 size-4" />
                Billing history
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={`${basePath}/organization/quotes`}>
                <FileTextIcon className="mr-2 size-4" />
                Quotes
              </SidebarLink>
            </SidebarItem>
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
                View API Docs
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </SidebarComponent>
  );
};
