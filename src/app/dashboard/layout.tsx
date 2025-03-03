import { ImpersonationBanner } from "@/components/admin/impersonation/banner";
import { CountdownBanner } from "@/components/dashboard/layout/countdown-banner";
import { Header } from "@/components/dashboard/layout/header";
import { DashboardSidebar } from "@/components/dashboard/layout/sidebar";
import { FloatingBanner } from "@/components/ui/floating-banner";
import { validateBrowserSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { AlertCircle } from "lucide-react";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  const { organization } = await validateBrowserSession();

  return (
    <div className="flex h-screen w-full">
      <div className="hidden border-r bg-muted/40 md:block">
        <DashboardSidebar />
      </div>
      <div className="flex w-full flex-col overflow-y-auto">
        <Header />
        <CountdownBanner
          message={
            "The ArjanCodes Business Portal is live! 🎉 Purchase 2 courses or more before March 10 and get a 20% discount!"
          }
          endDateTime={new Date("2025-03-10T23:59:59-08:00")}
        />
        <ImpersonationBanner />
        <div
          className={cn("flex-1", !organization?.active ? "relative pb-8" : "")}
        >
          {children}
          {!organization?.active ? (
            <FloatingBanner
              position="bottom"
              showCloseButton={false}
              variant="primary"
            >
              <div className="flex items-center gap-3">
                <div>
                  <AlertCircle className="size-5" />
                </div>
                <p className="text-sm font-medium md:text-base">
                  Your organization is currently in review. You can use the
                  platform but some features are disabled.
                </p>
              </div>
            </FloatingBanner>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default Layout;
