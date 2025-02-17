import { AvatarMenu } from "@/components/ui/avatar-menu";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import { HamburgerMenu } from "./hamburger-menu";

export const Header = async () => {
  const { user } = await validateBrowserSession();

  const dashboardActiveRoutes = ["/dashboard/courses", "/dashboard/learners"];
  const settingsActiveRoutes = [
    "/dashboard/organization",
    "/dashboard/organization/members",
    "/dashboard/organization/billing",
    "/dashboard/organization/billing-history",
  ];

  return (
    <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-4 lg:h-16 lg:px-6">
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
