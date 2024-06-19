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

  return <>{children}</>;
};

export default Layout;
