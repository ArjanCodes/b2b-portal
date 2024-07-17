import { AvatarMenu } from "./avatar-menu";
import { HamburgerMenu } from "./hamburger-menu";
import { ModeToggle } from "./mode-toggle";

export const Header = () => {
  return (
    <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-4 lg:h-[60px] lg:px-6">
      <HamburgerMenu />
      <div className="w-full flex-1" />
      <ModeToggle />
      <AvatarMenu />
    </header>
  );
};
