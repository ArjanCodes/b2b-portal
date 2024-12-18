import { HamburgerMenu } from "@/components/admin/layout/hamburger-menu";
import { AvatarMenu } from "@/components/ui/avatar-menu";

import { ModeToggle } from "@/components/ui/mode-toggle";
import { config } from "@/config";

import { validateBrowserSession } from "@/lib/auth/session";

export const Header = async () => {
  const { user } = await validateBrowserSession();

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
          supportEmail={config.supportEmail}
        />
      ) : null}
    </header>
  );
};
