"use client";

import {
  BookOpenText,
  Building,
  FileText,
  InboxIcon,
  ReceiptText,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SidebarItem, SidebarLink } from "@/components/ui/sidebar";
import {
  organizationSectionHref,
  organizationSections,
} from "@/features/organizations/sections";
import { cn } from "@/lib/utils";
import { useSidebarOrganization } from "./organization-context";

const sections = [
  { href: "/admin/organizations", label: "Organizations", icon: Building },
  { href: "/admin/quotes", label: "Quotes", icon: FileText },
  { href: "/admin/invoices", label: "Invoices", icon: ReceiptText },
  { href: "/admin/courses", label: "Courses", icon: BookOpenText },
];

const linkClassName =
  "hover:bg-background/60 data-[active=true]:bg-background data-[active=true]:shadow-xs";

const subLinkClassName = cn(linkClassName, "py-2 text-sm");

export const AdminNav = (props: { inboxCount: number }) => {
  const { inboxCount } = props;
  const organization = useSidebarOrganization();

  return (
    <nav className="grid items-start px-2 text-sm font-medium md:px-4">
      <SidebarItem>
        <SidebarLink href="/admin" className={linkClassName}>
          <InboxIcon className="size-4" />
          Inbox
          {inboxCount > 0 ? (
            <Badge
              variant="outline"
              className="ml-auto rounded-full bg-background px-2 py-0 text-xs tabular-nums"
            >
              {inboxCount}
            </Badge>
          ) : null}
        </SidebarLink>
      </SidebarItem>
      {sections.map(({ href, label, icon: Icon }) => {
        const isOrganizationGroup =
          href === "/admin/organizations" && organization !== null;

        return (
          <SidebarItem key={href}>
            <SidebarLink
              href={href}
              highlightSublinks
              isActive={isOrganizationGroup ? false : undefined}
              className={linkClassName}
            >
              <Icon className="size-4" />
              {label}
            </SidebarLink>
            {isOrganizationGroup ? (
              <nav className="ml-6 grid gap-1 py-1">
                <span className="truncate px-3 py-1 text-xs font-semibold text-muted-foreground">
                  {organization.name}
                </span>
                <SidebarLink
                  href={organizationSectionHref(organization.id)}
                  className={subLinkClassName}
                >
                  Overview
                </SidebarLink>
                {organizationSections.map(({ segment, label }) => (
                  <SidebarLink
                    key={segment}
                    href={organizationSectionHref(organization.id, segment)}
                    className={subLinkClassName}
                  >
                    {label}
                  </SidebarLink>
                ))}
              </nav>
            ) : null}
          </SidebarItem>
        );
      })}
    </nav>
  );
};
