import type { OrganizationStatus } from "@prisma/client";
import { ImpersonationBanner } from "@/components/admin/impersonation/banner";
import { Header } from "@/components/dashboard/layout/header";
import { DashboardSidebar } from "@/components/dashboard/layout/sidebar";
import { DisabledAccountAlert } from "@/features/organizations/components/disabled-account-alert";
import { PendingApprovalAlert } from "@/features/organizations/components/pending-approval-alert";
import { requireOrganization } from "@/lib/auth/rsc";

type Props = {
  children: React.ReactNode;
};

const statusAlerts: Partial<Record<OrganizationStatus, () => React.ReactNode>> =
  {
    PENDING: PendingApprovalAlert,
    DISABLED: DisabledAccountAlert,
  };

const Layout = async (props: Props) => {
  const { children } = props;

  const { organization } = await requireOrganization();

  const StatusAlert = organization
    ? statusAlerts[organization.status]
    : undefined;

  return (
    <div className="flex h-screen w-full">
      <aside
        aria-label="Sidebar"
        className="hidden border-r bg-muted/40 md:block"
      >
        <DashboardSidebar />
      </aside>
      <div className="flex w-full min-w-0 flex-col overflow-y-auto">
        <Header />
        <ImpersonationBanner />
        {StatusAlert ? <StatusAlert /> : null}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
};

export default Layout;
