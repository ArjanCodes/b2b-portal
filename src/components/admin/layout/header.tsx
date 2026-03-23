import { AvatarMenu } from "@/components/ui/avatar-menu";
import { Brand } from "@/components/ui/brand";
import { config } from "@/config";

import { Button } from "@/components/ui/button";
import { validateBrowserSession } from "@/lib/auth/session";
import Link from "next/link";

export const Header = async () => {
  const { user } = await validateBrowserSession();

  return (
    <header className="flex h-16 min-h-16 items-center gap-4 border-b bg-muted/40 px-4 lg:px-6">
      <Brand />
      <div className="w-full flex-1" />
      <Button asChild variant="ghost">
        <Link href="/admin/organizations">Organizations</Link>
      </Button>
      <Button asChild variant="ghost">
        <Link href="/admin/courses">Courses</Link>
      </Button>
      {user ? (
        <AvatarMenu
          name={user.name}
          email={user.email}
          isSysAdmin={user.isSysAdmin}
          supportEmail={config.email.support}
        />
      ) : null}
    </header>
  );
};
