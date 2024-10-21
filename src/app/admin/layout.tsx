import { Header } from "@/components/admin/layout/header";
import { AdminSidebar } from "@/components/admin/layout/sidebar";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  return (
    <div className="grid min-h-screen w-full md:grid-cols-[250px_1fr] lg:grid-cols-[280px_1fr]">
      <div className="hidden border-r bg-muted/40 md:block">
        <AdminSidebar />
      </div>
      <div className="flex flex-col">
        <Header />
        {children}
      </div>
    </div>
  );
};

export default Layout;
