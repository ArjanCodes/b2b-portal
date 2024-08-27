import { validateLuciaSession } from "@/lib/auth";
import { AvatarMenu } from "../../ui/avatar-menu";
import { ModeToggle } from "../../ui/mode-toggle";
import { HamburgerMenu } from "./hamburger-menu";

export const Header = async () => {
  const { user } = await validateLuciaSession();

  return (
    <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-4 lg:h-[60px] lg:px-6">
      <HamburgerMenu />
      <div className="w-full flex-1" />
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
