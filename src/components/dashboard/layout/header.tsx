import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import { SquareArrowOutUpRight } from "lucide-react";
import { AvatarMenu } from "../../ui/avatar-menu";
import { ModeToggle } from "../../ui/mode-toggle";
import { HamburgerMenu } from "./hamburger-menu";
import { HeaderLink } from "./header-link";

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
    <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-4 lg:h-[60px] lg:px-6">
      <HamburgerMenu />
      <div className="w-full flex-1" />
      {user ? (
        <>
          <HeaderLink
            className="hidden md:inline-block"
            linkProps={{
              href: "/dashboard",
              activeLinks: dashboardActiveRoutes,
            }}
          >
            Dashboard
          </HeaderLink>
          <HeaderLink
            className="hidden md:inline-block"
            linkProps={{
              href: "/dashboard/profile",
              activeLinks: settingsActiveRoutes,
            }}
          >
            Settings
          </HeaderLink>
          <HeaderLink
            className="hidden md:inline-flex md:gap-2"
            linkProps={{ href: "/api/v0/reference", target: "_blank" }}
          >
            API reference
            <SquareArrowOutUpRight className="size-4" />
          </HeaderLink>
        </>
      ) : null}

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
