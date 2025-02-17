import { Header } from "@/components/admin/layout/header";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  return (
    <div className="flex h-screen flex-col">
      <Header />
      <main className="h-screen overflow-y-auto">{children}</main>
    </div>
  );
};

export default Layout;
