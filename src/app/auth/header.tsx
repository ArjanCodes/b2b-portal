import { ModeToggle } from "@/components/dashboard/layout/mode-toggle";
import Image from "next/image";
import Link from "next/link";

export const AuthHeader = async () => {
  return (
    <header className="flex h-[64px] items-center gap-4 border-b px-4 lg:px-6">
      <div className="flex items-center px-4 lg:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <Image
            src="/logo-dark.png"
            width={140}
            height={70}
            alt="ArjanCodes Logo"
            className="hidden hover:brightness-110 dark:block"
          />
          <Image
            src="/logo-light.png"
            width={140}
            height={70}
            alt="ArjanCodes Logo"
            className="block hover:brightness-95 dark:hidden"
          />
        </Link>
      </div>
      <div className="w-full flex-1" />
      <ModeToggle />
    </header>
  );
};
