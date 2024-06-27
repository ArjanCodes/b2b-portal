import {
  Armchair,
  Building,
  Home,
  Menu,
  Package2,
  School,
  Settings,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { HamburgerMenuLink } from "./hamburger-menu-link";

export const HamburgerMenu = () => {
  const basePath = "/dashboard";

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="shrink-0 md:hidden">
          <Menu className="h-5 w-5" />
          <span className="sr-only">Toggle navigation menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex flex-col">
        <nav className="grid gap-2 text-lg font-medium">
          <Link
            href={basePath}
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <Package2 className="h-6 w-6" />
            <span className="sr-only">ArjanCodes</span>
          </Link>
          <HamburgerMenuLink href={basePath}>
            <Home className="h-5 w-5" />
            Home
          </HamburgerMenuLink>
          <HamburgerMenuLink href={basePath + "/seats"}>
            <Armchair className="h-5 w-5" />
            Seats
          </HamburgerMenuLink>
          <HamburgerMenuLink href={basePath + "/courses"}>
            <School className="h-5 w-5" />
            Courses
          </HamburgerMenuLink>
          <HamburgerMenuLink href={basePath + "/organization"}>
            <Building className="h-5 w-5" />
            Organization
          </HamburgerMenuLink>
          <HamburgerMenuLink href={basePath + "/settings"}>
            <Settings className="h-5 w-5" />
            Settings
          </HamburgerMenuLink>
        </nav>
      </SheetContent>
    </Sheet>
  );
};
