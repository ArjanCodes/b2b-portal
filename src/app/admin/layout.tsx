import { AdminHeader } from "@/components/admin/layout/header";
import { OrganizationSidebarProvider } from "@/components/admin/layout/organization-context";
import { AdminSidebar } from "@/components/admin/layout/sidebar";
import { loadInboxCount } from "@/features/inbox/load";
import { requireSysAdmin } from "@/lib/auth/rsc";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  const { user } = await requireSysAdmin();
  const inboxCount = await loadInboxCount();

  return (
    <OrganizationSidebarProvider>
      <div className="flex h-screen w-full">
        <aside
          aria-label="Sidebar"
          className="hidden border-r bg-muted/40 md:block"
        >
          <AdminSidebar inboxCount={inboxCount} />
        </aside>
        <div
          data-admin-main
          className="flex min-w-0 w-full flex-col overflow-y-auto"
        >
          <AdminHeader user={user} inboxCount={inboxCount} />
          <main className="flex-1">{children}</main>
        </div>
      </div>
    </OrganizationSidebarProvider>
  );
};

export default Layout;
