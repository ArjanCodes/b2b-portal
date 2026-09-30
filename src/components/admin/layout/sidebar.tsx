import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarHeader,
  SidebarLink,
} from "@/components/ui/sidebar";
import { AdminNav } from "./admin-nav";

type Props = {
  inboxCount: number;
};

export const AdminSidebar = (props: Props) => {
  const { inboxCount } = props;

  return (
    <SidebarComponent className="w-[280px]">
      <SidebarHeader>
        <Brand href="/admin" />
      </SidebarHeader>
      <SidebarContent>
        <AdminNav inboxCount={inboxCount} />
      </SidebarContent>
      <div className="border-t px-2 py-2 text-sm font-medium md:px-4">
        <SidebarLink href="/dashboard">
          <ArrowLeft className="size-4" />
          Back to dashboard
        </SidebarLink>
      </div>
    </SidebarComponent>
  );
};
