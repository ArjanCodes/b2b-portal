import { MenuIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "./button";
import { Sheet, SheetContent, SheetTrigger } from "./sheet";

export const MobileSidebar = () => {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="shrink-0 md:hidden">
          <MenuIcon className="h-5 w-5" />
          <span className="sr-only">Toggle navigation menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left">
        <nav className="grid gap-6 text-lg font-medium">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <Image
              src="/logo.png"
              alt="ArjanCodes Logo"
              width={144}
              height={32}
              className="hover:brightness-110 transition duration-200 ease-in-out"
            />
            <span className="sr-only">Acme Inc</span>
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
};
