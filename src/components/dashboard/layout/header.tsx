import { Button } from "@/components/ui/button";
import { validateLuciaSession } from "@/lib/auth";
import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";
import { AvatarMenu } from "../../ui/avatar-menu";
import { ModeToggle } from "../../ui/mode-toggle";
import { HamburgerMenu } from "./hamburger-menu";

export const Header = async () => {
  const { user } = await validateLuciaSession();

  return (
    <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-4 lg:h-[60px] lg:px-6">
      <HamburgerMenu />
      <div className="w-full flex-1" />
      <Button asChild variant="ghost" className="hidden md:inline-block">
        <Link href="/dashboard">Dashboard</Link>
      </Button>
      <Button asChild variant="ghost" className="hidden md:inline-block">
        <Link href="/dashboard/profile">Settings</Link>
      </Button>
      <Button
        asChild
        variant="ghost"
        className="hidden md:inline-flex md:gap-2"
      >
        <Link href="/api/v0/reference">
          <span>API reference</span>
          <SquareArrowOutUpRight className="size-4" />
        </Link>
      </Button>

      <ModeToggle />
      {user ? (
        <AvatarMenu
          name={user.name}
          email={user.email}
          isSysAdmin={user.isSysAdmin}
        />
      ) : null}
    </header>
  );
};
