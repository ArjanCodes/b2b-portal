import {
  BookOpenText,
  Building,
  FileText,
  InboxIcon,
  ReceiptText,
} from "lucide-react";
import { AvatarMenu } from "@/components/ui/avatar-menu";
import { Badge } from "@/components/ui/badge";
import { Brand } from "@/components/ui/brand";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { config } from "@/config";
import type { User } from "@/lib/auth/core";

const sections = [
  { href: "/admin/organizations", label: "Organizations", icon: Building },
  { href: "/admin/quotes", label: "Quotes", icon: FileText },
  { href: "/admin/invoices", label: "Invoices", icon: ReceiptText },
  { href: "/admin/courses", label: "Courses", icon: BookOpenText },
];

const linkClassName =
  "hover:bg-background/60 data-[active=true]:bg-background data-[active=true]:shadow-xs";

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
        <nav className="grid items-start px-2 text-sm font-medium md:px-4">
          <SidebarItem>
            <SidebarLink href="/admin" className={linkClassName}>
              <InboxIcon className="size-4" />
              Inbox
              {inboxCount > 0 ? (
                <Badge
                  variant="outline"
                  className="ml-auto rounded-full bg-background px-2 py-0 text-xs tabular-nums"
                >
                  {inboxCount}
                </Badge>
              ) : null}
            </SidebarLink>
          </SidebarItem>
          {sections.map(({ href, label, icon: Icon }) => (
            <SidebarItem key={href}>
              <SidebarLink
                href={href}
                highlightSublinks
                className={linkClassName}
              >
                <Icon className="size-4" />
                {label}
              </SidebarLink>
            </SidebarItem>
          ))}
        </nav>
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
