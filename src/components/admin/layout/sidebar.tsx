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
    <SidebarComponent className="w-[260px] gap-4 px-3 pt-5 pb-4">
      <SidebarHeader className="h-auto gap-2.5 border-0 px-2 md:h-auto md:px-2">
        <Brand href="/admin" width={150} />
        <span className="rounded border border-primary/45 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em] text-primary uppercase">
          Admin
        </span>
      </SidebarHeader>
      <SidebarContent>
        <AdminNav inboxCount={inboxCount} />
      </SidebarContent>
      <div className="flex items-center gap-3 px-2 pt-2">
        <AvatarMenu
          name={user.name}
          email={user.email}
          isSysAdmin={user.isSysAdmin}
          supportEmail={config.email.support}
        />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>
    </SidebarComponent>
  );
};
