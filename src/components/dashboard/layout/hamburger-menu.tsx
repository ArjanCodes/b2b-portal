import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { HamburgerMenuLink } from "@/components/ui/hamburger-menu-link";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Armchair,
  Building,
  Home,
  Key,
  Menu,
  Package2Icon,
  Settings,
  Store,
} from "lucide-react";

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
            <HamburgerMenuLink href={basePath + "/seats"} basePath={basePath}>
              <Armchair className="size-5" />
              Assigned Seats
            </HamburgerMenuLink>
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink href={basePath + "/store"} basePath={basePath}>
              <Store className="size-5" />
              Store
            </HamburgerMenuLink>
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink href={basePath + "/orders"} basePath={basePath}>
              <Package2Icon className="size-5" />
              Orders
            </HamburgerMenuLink>
          </SheetClose>
          <Separator />
          <SheetClose asChild>
            <HamburgerMenuLink
              href={"/api/v0/reference"}
              basePath={basePath}
              target="_blank"
            >
              <Key className="size-5" />
              API Reference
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
            <HamburgerMenuLink href={basePath + "/profile"} basePath={basePath}>
              <Settings className="size-5" />
              Profile
            </HamburgerMenuLink>
          </SheetClose>
        </nav>
      </SheetContent>
    </Sheet>
  );
};
