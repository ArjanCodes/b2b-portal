import { CountdownBanner } from "@/components/dashboard/layout/countdown-banner";
import Image from "next/image";
import { AuthHeader } from "./header";

type Props = {
  children: React.ReactNode;
};

const Layout = (props: Props) => {
  const { children } = props;
  return (
    <div className="flex h-screen w-full flex-col overflow-y-auto">
      <AuthHeader />
      <CountdownBanner
        message={
          "The ArjanCodes Business Portal is live! 🎉 Purchase 2 courses or more before March 10 and get a 20% discount!"
        }
        endDateTime={new Date("2025-03-10T23:59:59-08:00")}
      />
      <div className="h-full w-full lg:grid lg:grid-cols-5">
        <div className="relative col-span-3 flex items-center justify-center px-8 py-8">
          {children}
        </div>
        <div className="hidden bg-muted lg:col-span-2 lg:block">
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
