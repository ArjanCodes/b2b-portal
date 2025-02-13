import { Header } from "@/components/admin/layout/header";

type Props = {
  children: React.ReactNode;
};

const Layout = async (props: Props) => {
  const { children } = props;

  return (
    <div className="grid min-h-screen w-full">
      <div className="flex flex-col">
        <Header />
        <main className="px-4">{children}</main>
      </div>
    </div>
  );
};

export default Layout;
