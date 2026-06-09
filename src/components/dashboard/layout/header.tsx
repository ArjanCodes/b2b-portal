import { AvatarMenu } from "@/components/ui/avatar-menu";
import { Brand } from "@/components/ui/brand";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import { HamburgerMenu } from "./hamburger-menu";

export const Header = async () => {
  const { user } = await validateBrowserSession();

  return (
    <header className="sticky top-0 z-30 flex h-14 min-h-14 items-center justify-between border-b bg-muted/40 px-4 backdrop-blur md:h-16 md:min-h-16 md:px-6">
      <HamburgerMenu />
      <div className="block md:hidden">
        <Brand className="w-40" />
      </div>
      <div className="hidden md:flex md:flex-1" />
      <div className="flex gap-4">
        <ModeToggle />
        {user ? (
          <AvatarMenu
            name={user.name}
            email={user.email}
            isSysAdmin={user.isSysAdmin}
            supportEmail={config.email.support}
          />
        ) : null}
      </div>
    </header>
  );
};
