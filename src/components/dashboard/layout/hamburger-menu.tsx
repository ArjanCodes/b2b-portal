import {
  Building,
  Home,
  Menu,
  Package2,
  School,
  Settings,
  ShoppingCart,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { config } from "@/config";
import { HamburgerMenuLink } from "./hamburger-menu-link";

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
            <Link
              href={basePath}
              className="flex items-center gap-2 text-lg font-semibold"
            >
              <Package2 className="size-6" />
              <span className="sr-only">ArjanCodes</span>
            </Link>
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink href={basePath}>
              <Home className="size-5" />
              Home
            </HamburgerMenuLink>
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink href={basePath + "/orders"}>
              <ShoppingCart className="size-5" />
              Orders
            </HamburgerMenuLink>
          </SheetClose>
          {config.featureFlags.orderingEnabled ? (
            <SheetClose asChild>
              <HamburgerMenuLink href={basePath + "/products"}>
                <School className="size-5" />
                Products
              </HamburgerMenuLink>
            </SheetClose>
          ) : null}
          <SheetClose asChild>
            <HamburgerMenuLink href={basePath + "/organization"}>
              <Building className="size-5" />
              Organization
            </HamburgerMenuLink>
          </SheetClose>

          <SheetClose asChild>
            <HamburgerMenuLink href={basePath + "/settings"}>
              <Settings className="size-5" />
              Settings
            </HamburgerMenuLink>
          </SheetClose>
        </nav>
      </SheetContent>
    </Sheet>
  );
};
