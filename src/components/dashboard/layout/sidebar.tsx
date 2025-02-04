import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { BookOpenText, GraduationCap, Home } from "lucide-react";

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
              Overview
            </SidebarLink>
          </SidebarItem>

          <SidebarItem>
            <SidebarLink href={basePath + "/courses"} highlightSublinks>
              <BookOpenText className="size-4" />
              Courses
            </SidebarLink>
          </SidebarItem>
          <SidebarItem>
            <SidebarLink href={basePath + "/learners"} highlightSublinks>
              <GraduationCap className="size-4" />
              Learners
            </SidebarLink>
          </SidebarItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
