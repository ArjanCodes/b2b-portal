import { AvatarMenu } from "@/components/ui/avatar-menu";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { config } from "@/config";
import type { User } from "@/lib/auth/core";

type Props = {
  user: User;
};

export const AdminHeader = (props: Props) => {
  const { user } = props;

  return (
    <header className="sticky top-0 z-30 flex h-14 min-h-14 items-center justify-end gap-4 border-b bg-muted/40 px-4 backdrop-blur md:h-16 md:min-h-16 md:px-6">
      <ModeToggle />
      <AvatarMenu
        name={user.name}
        email={user.email}
        isSysAdmin={user.isSysAdmin}
        supportEmail={config.email.support}
      />
    </header>
  );
};
