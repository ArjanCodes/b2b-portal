import Image from "next/image";
import { AuthHeader } from "./header";

type Props = {
  children: React.ReactNode;
};

const Layout = (props: Props) => {
  const { children } = props;
  return (
    <div>
      <AuthHeader />
      <div className="w-full lg:grid lg:min-h-svh lg:grid-cols-2">
        <div className="relative flex items-center justify-center py-12">
          {children}
        </div>
        <div className="hidden bg-muted lg:block">
          <Image
            loading="eager"
            src="/bg-auth.jpg"
            alt="Image"
            width="1920"
            height="1080"
            className="size-full object-cover dark:brightness-[0.5] dark:saturate-50"
          />
        </div>
      </div>
    </div>
  );
};

export default Layout;
