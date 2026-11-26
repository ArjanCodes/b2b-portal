import { AvatarMenu } from "@/components/ui/avatar-menu";
import { Brand } from "@/components/ui/brand";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { config } from "@/config";
import type { User } from "@/lib/auth/core";
import { AdminHamburgerMenu } from "./hamburger-menu";

type Props = {
  user: User;
  inboxCount: number;
};

export const AdminHeader = (props: Props) => {
  const { user, inboxCount } = props;

  return (
    <header className="sticky top-0 z-30 flex h-14 min-h-14 items-center justify-between gap-4 border-b bg-muted/40 px-4 backdrop-blur md:h-16 md:min-h-16 md:px-6">
      <AdminHamburgerMenu inboxCount={inboxCount} />
      <div className="md:hidden">
        <Brand href="/admin" className="w-40" />
      </div>
      <div className="ml-auto flex gap-4">
        <ModeToggle />
        <AvatarMenu
          name={user.name}
          email={user.email}
          isSysAdmin={user.isSysAdmin}
          supportEmail={config.email.support}
        />
      </div>
    </header>
  );
};
