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
  BookOpenText,
  Building,
  GraduationCap,
  Home,
  Menu,
  SquareArrowOutUpRight,
  User2,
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
        <SheetTitle className="sr-only">Navigation menu</SheetTitle>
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
            <HamburgerMenuLink href={basePath + "/courses"} basePath={basePath}>
              <BookOpenText className="size-5" />
              Courses
            </HamburgerMenuLink>
          </SheetClose>
          <SheetClose asChild>
            <HamburgerMenuLink
              href={basePath + "/learners"}
              basePath={basePath}
            >
              <GraduationCap className="size-5" />
              Learners
            </HamburgerMenuLink>
          </SheetClose>
          <Separator />
          <SheetClose asChild>
            <HamburgerMenuLink href={basePath + "/profile"} basePath={basePath}>
              <User2 className="size-5" />
              Profile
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
