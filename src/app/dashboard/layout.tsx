import { ImpersonationBanner } from "@/components/admin/impersonation/banner";
import { Header } from "@/components/dashboard/layout/header";
import { DashboardSidebar } from "@/components/dashboard/layout/sidebar";
import { PendingApprovalAlert } from "@/features/organizations/components/pending-approval-alert";
import { isActiveOrg } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  const { organization } = await requireOrganization();

  return (
    <div className="flex h-screen w-full">
      <div className="hidden border-r bg-muted/40 md:block">
        <DashboardSidebar />
      </div>
      <div className="flex w-full flex-col overflow-y-auto">
        <Header />
        <ImpersonationBanner />
        {organization && !isActiveOrg(organization) ? (
          <PendingApprovalAlert />
        ) : null}
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
};

export default Layout;
