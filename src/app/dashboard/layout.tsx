import { Header } from "@/components/dashboard/layout/header";
import { Sidebar } from "@/components/dashboard/layout/sidebar";
import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <div className="hidden border-r bg-muted/40 md:block">
        <Sidebar />
      </div>
      <div className="flex flex-col">
        <Header />
        {children}
      </div>
    </div>
  );
};

export default Layout;
