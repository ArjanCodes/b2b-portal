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
        <div className="border-r bg-sidebar">
          <AdminSidebar user={user} inboxCount={inboxCount} />
        </div>
        <main data-admin-main className="flex w-full flex-col overflow-y-auto">
          {children}
        </main>
      </div>
    </OrganizationSidebarProvider>
  );
};

export default Layout;
