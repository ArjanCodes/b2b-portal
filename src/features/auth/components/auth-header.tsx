import Image from "next/image";
import Link from "next/link";
import { ModeToggle } from "@/components/ui/mode-toggle";

export const AuthHeader = async () => {
  return (
    <header className="flex h-[64px] min-h-[64px] items-center gap-4 border-b px-4 lg:px-6">
      <div className="flex items-center px-4 lg:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <Image
            loading="eager"
            src="/logo-dark.png"
            width={11353}
            height={2811}
            sizes="190px"
            style={{ width: 190, height: "auto" }}
            alt="ArjanCodes Logo"
            className="hidden hover:brightness-110 dark:block"
          />
          <Image
            loading="eager"
            src="/logo-light.png"
            width={11303}
            height={2744}
            sizes="190px"
            style={{ width: 190, height: "auto" }}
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
