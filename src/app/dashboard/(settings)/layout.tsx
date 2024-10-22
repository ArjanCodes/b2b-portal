import { ImpersonationBanner } from "@/components/admin/impersonation/banner";
import { Header } from "@/components/dashboard/layout/header";
import { SettingsSidebar } from "@/components/dashboard/settings/sidebar";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <div className="hidden border-r bg-muted/40 md:block">
        <SettingsSidebar />
      </div>
      <div className="flex flex-col">
        <Header />
        <ImpersonationBanner />
        {children}
      </div>
    </div>
  );
};

export default Layout;
