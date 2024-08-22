import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { HamburgerMenuLink } from "@/components/ui/hamburger-menu-link";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Building, Home, Menu, Settings, ShoppingCart } from "lucide-react";

export const HamburgerMenu = () => {
  const basePath = "/dashboard";

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="shrink-0 md:hidden">
          <Menu className="size-5" />
          <span className="sr-only">Toggle navigation menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex flex-col">
        <nav className="grid gap-2 text-lg font-medium">
          <SheetClose asChild>
            <Brand width={160} height={70} className="mb-4" />
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink href={basePath} basePath={basePath}>
              <Home className="size-5" />
              Home
            </HamburgerMenuLink>
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink
              href={basePath + "/products"}
              basePath={basePath}
            >
              <ShoppingCart className="size-5" />
              Products
            </HamburgerMenuLink>
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink
              href={basePath + "/organization"}
              basePath={basePath}
            >
              <Building className="size-5" />
              Organization
            </HamburgerMenuLink>
          </SheetClose>

          <SheetClose asChild>
            <HamburgerMenuLink
              href={basePath + "/settings"}
              basePath={basePath}
            >
              <Settings className="size-5" />
              Settings
            </HamburgerMenuLink>
          </SheetClose>
        </nav>
      </SheetContent>
    </Sheet>
  );
};
