import { validateSession } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
import AvatarMenu from "./avatar-menu";
import { MobileSidebar } from "./mobile-sidebar";

export const Header = async () => {
  const { user } = await validateSession();

  return (
    <header className="sticky top-0 flex h-16 items-center justify-between w-full gap-4 border-b bg-background px-4 md:px-6">
      <nav className="hidden flex-col gap-6 text-lg font-medium md:flex md:flex-row md:items-center md:gap-5 md:text-sm lg:gap-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-semibold md:text-base"
        >
          <Image
            src="/logo.png"
            alt="ArjanCodes Logo"
            width={144}
            height={32}
            className="hover:brightness-110 transition duration-200 ease-in-out"
          />
          <span className="sr-only">ArjanCodes Business</span>
        </Link>
      </nav>
      <MobileSidebar />
      <div>{user ? <AvatarMenu /> : null}</div>
    </header>
  );
};
