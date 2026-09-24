import { AvatarMenu } from "@/components/ui/avatar-menu";
import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { config } from "@/config";
import type { User } from "@/lib/auth/core";
import { AdminNav } from "./admin-nav";

type Props = {
  user: User;
  inboxCount: number;
};

export const AdminSidebar = (props: Props) => {
  const { user, inboxCount } = props;

  return (
    <SidebarComponent className="w-[280px]">
      <SidebarHeader className="gap-2">
        <Brand href="/admin" />
        <span className="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
          Admin
        </span>
      </SidebarHeader>
      <SidebarContent>
        <AdminNav inboxCount={inboxCount} />
      </SidebarContent>
      <div className="flex items-center gap-3 border-t p-4">
        <AvatarMenu
          name={user.name}
          email={user.email}
          isSysAdmin={user.isSysAdmin}
          supportEmail={config.email.support}
        />
        <div className="min-w-0 text-xs">
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-muted-foreground">{user.email}</p>
        </div>
      </div>
    </SidebarComponent>
  );
};
