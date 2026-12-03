"use client";

import { SidebarItem, SidebarLink } from "@/components/ui/sidebar";
import {
  organizationSectionHref,
  organizationSections,
} from "@/features/organizations/sections";
import { adminNavGroups } from "./nav-items";
import { useSidebarOrganization } from "./organization-context";

const NavGroup = (props: { label: string; children: React.ReactNode }) => (
  <nav
    aria-label={props.label}
    className="grid items-start px-2 text-sm font-medium md:px-4"
  >
    <h3 className="py-2 text-xs font-semibold text-muted-foreground">
      {props.label}
    </h3>
    <ul className="grid items-start">{props.children}</ul>
  </nav>
);

export const InboxBadge = (props: { count: number }) =>
  props.count > 0 ? (
    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground tabular-nums">
      {props.count}
    </span>
  ) : null;

export const AdminNav = (props: { inboxCount: number }) => {
  const { inboxCount } = props;
  const organization = useSidebarOrganization();

  return (
    <div className="grid gap-8">
      {adminNavGroups.map((group) => (
        <NavGroup key={group.label} label={group.label}>
          {group.items.map((item) => (
            <SidebarItem key={item.href}>
              <SidebarLink
                href={item.href}
                highlightSublinks={item.highlightSublinks}
                isActive={
                  item.isOrganizations && organization ? false : undefined
                }
              >
                <item.icon className="size-4" />
                {item.label}
                {item.isInbox ? <InboxBadge count={inboxCount} /> : null}
              </SidebarLink>
              {item.isOrganizations && organization ? (
                <div className="my-1 ml-5 grid items-start gap-1 border-l pl-2">
                  <span className="truncate px-3 pt-1 pb-2 font-semibold text-foreground">
                    {organization.name}
                  </span>
                  <SidebarLink
                    href={organizationSectionHref(organization.id)}
                    className="py-2"
                  >
                    Overview
                  </SidebarLink>
                  {organizationSections.map(({ segment, label }) => (
                    <SidebarLink
                      key={segment}
                      href={organizationSectionHref(organization.id, segment)}
                      className="py-2"
                    >
                      {label}
                    </SidebarLink>
                  ))}
                </div>
              ) : null}
            </SidebarItem>
          ))}
        </NavGroup>
      ))}
    </div>
  );
};
