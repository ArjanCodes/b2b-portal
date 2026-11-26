import { Menu, SquareArrowOutUpRight } from "lucide-react";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { HamburgerMenuLink } from "@/components/ui/hamburger-menu-link";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  dashboardBasePath,
  mainNavItems,
  organizationNav,
  profileNavItem,
} from "./nav-items";

export const HamburgerMenu = () => {
  const basePath = dashboardBasePath;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="shrink-0 md:hidden">
          <Menu className="size-5" />
          <span className="sr-only">Toggle navigation menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex flex-col overflow-y-auto">
        <SheetTitle className="sr-only">Navigation menu</SheetTitle>
        <nav className="grid gap-2 text-lg font-medium">
          <SheetClose asChild>
            <Brand width={160} className="mb-4" />
          </SheetClose>
          {mainNavItems.map(({ href, label, icon: Icon, exact }) => (
            <SheetClose asChild key={href}>
              <HamburgerMenuLink href={href} basePath={basePath} exact={exact}>
                <Icon className="size-5" />
                {label}
              </HamburgerMenuLink>
            </SheetClose>
          ))}
          <Separator />
          <SheetClose asChild>
            <HamburgerMenuLink href={profileNavItem.href} basePath={basePath}>
              <profileNavItem.icon className="size-5" />
              {profileNavItem.label}
            </HamburgerMenuLink>
          </SheetClose>
          <p className="flex items-center gap-4 pt-2 text-xs font-semibold text-muted-foreground">
            <organizationNav.icon className="size-4" />
            {organizationNav.label}
          </p>
          {organizationNav.items.map(({ href, label, icon: Icon }) => (
            <SheetClose asChild key={href}>
              <HamburgerMenuLink href={href} basePath={basePath} exact>
                <Icon className="size-5" />
                {label}
              </HamburgerMenuLink>
            </SheetClose>
          ))}
          <SheetClose asChild>
            <HamburgerMenuLink
              href={"/api/v0/reference"}
              basePath={basePath}
              target="_blank"
            >
              <SquareArrowOutUpRight className="mr-2 size-4" />
              View API Docs
            </HamburgerMenuLink>
          </SheetClose>
        </nav>
      </SheetContent>
    </Sheet>
  );
};
