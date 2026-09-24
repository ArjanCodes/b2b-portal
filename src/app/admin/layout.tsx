import { AdminSidebar } from "@/components/admin/layout/sidebar";
import { loadInbox } from "@/features/inbox/load";
import { requireSysAdmin } from "@/lib/auth/rsc";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  const { user } = await requireSysAdmin();
  const inbox = await loadInbox();

  return (
    <div className="flex h-screen w-full">
      <div className="border-r bg-muted">
        <AdminSidebar user={user} inboxCount={inbox.total} />
      </div>
      <main className="flex w-full flex-col overflow-y-auto">{children}</main>
    </div>
  );
};

export default Layout;
