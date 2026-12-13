import Image from "next/image";
import { AuthHeader } from "@/features/auth/components/auth-header";

type Props = {
  children: React.ReactNode;
};

const Layout = (props: Props) => {
  const { children } = props;
  return (
    <div className="flex h-screen w-full flex-col">
      <AuthHeader />
      <div className="h-full w-full lg:grid lg:grid-cols-5">
        <div className="relative col-span-3 flex items-center justify-center px-8 py-8">
          {children}
        </div>
        <div className="hidden bg-muted lg:col-span-2 lg:block">
          {/* Lazy, so a phone, where it is hidden, never downloads it. */}
          <Image
            src="/bg-auth.jpg"
            sizes="40vw"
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
