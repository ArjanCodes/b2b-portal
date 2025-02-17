import { ImpersonationBanner } from "@/components/admin/impersonation/banner";
import { CountdownBanner } from "@/components/dashboard/layout/countdown-banner";
import { Header } from "@/components/dashboard/layout/header";
import { DashboardSidebar } from "@/components/dashboard/layout/sidebar";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  return (
    <div className="flex h-screen w-full">
      <div className="hidden border-r bg-muted/40 md:block">
        <DashboardSidebar />
      </div>
      <div className="flex w-full flex-col">
        <Header />
        <CountdownBanner
          message={
            "The ArjanCodes Business Portal is live! 🎉 Purchase 2 courses or more before March 10 and get a 20% discount!"
          }
          endDateTime={new Date("2025-03-10T23:59:59-08:00")}
        />
        <ImpersonationBanner />
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export default Layout;
