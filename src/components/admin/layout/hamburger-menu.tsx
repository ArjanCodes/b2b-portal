"use client";

import { ArrowLeft, Menu } from "lucide-react";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { HamburgerMenuLink } from "@/components/ui/hamburger-menu-link";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  organizationSectionHref,
  organizationSections,
} from "@/features/organizations/sections";
import { InboxBadge } from "./admin-nav";
import { adminNavGroups } from "./nav-items";
import { useSidebarOrganization } from "./organization-context";

export const AdminHamburgerMenu = (props: { inboxCount: number }) => {
  const { inboxCount } = props;
  const organization = useSidebarOrganization();
  const basePath = "/admin";

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="shrink-0 md:hidden">
          <Menu className="size-5" />
          <span className="sr-only">Toggle navigation menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        aria-describedby={undefined}
        className="flex flex-col overflow-y-auto"
      >
        <SheetTitle className="sr-only">Navigation menu</SheetTitle>
        <nav className="grid gap-2 text-lg font-medium">
          <SheetClose asChild>
            <Brand href="/admin" width={160} className="mb-4" />
          </SheetClose>
          {adminNavGroups.map((group) => (
            <div key={group.label} className="grid gap-2">
              <h3 className="pt-2 text-xs font-semibold text-muted-foreground">
                {group.label}
              </h3>
              {group.items.map((item) => (
                <div key={item.href} className="grid gap-1">
                  <SheetClose asChild>
                    <HamburgerMenuLink
                      href={item.href}
                      basePath={basePath}
                      exact={item.isOrganizations}
                    >
                      <item.icon className="size-5" />
                      {item.label}
                      {item.isInbox ? <InboxBadge count={inboxCount} /> : null}
                    </HamburgerMenuLink>
                  </SheetClose>
                  {item.isOrganizations && organization ? (
                    <div className="ml-5 grid gap-1 border-l pl-2 text-base">
                      <span className="truncate px-3 pt-1 pb-1 font-semibold text-foreground">
                        {organization.name}
                      </span>
                      <SheetClose asChild>
                        <HamburgerMenuLink
                          href={organizationSectionHref(organization.id)}
                          basePath={basePath}
                          exact
                        >
                          Overview
                        </HamburgerMenuLink>
                      </SheetClose>
                      {organizationSections.map(({ segment, label }) => (
                        <SheetClose key={segment} asChild>
                          <HamburgerMenuLink
                            href={organizationSectionHref(
                              organization.id,
                              segment,
                            )}
                            basePath={basePath}
                          >
                            {label}
                          </HamburgerMenuLink>
                        </SheetClose>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
          <Separator />
          <SheetClose asChild>
            <HamburgerMenuLink href="/dashboard" basePath="/dashboard">
              <ArrowLeft className="size-5" />
              Back to dashboard
            </HamburgerMenuLink>
          </SheetClose>
        </nav>
      </SheetContent>
    </Sheet>
  );
};
