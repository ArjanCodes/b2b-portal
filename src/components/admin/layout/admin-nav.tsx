"use client";

import {
  BookOpenText,
  Building,
  FileText,
  InboxIcon,
  ReceiptText,
} from "lucide-react";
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
  "px-2.5 py-[9px] text-sm font-medium text-secondary-foreground/85 hover:bg-muted-foreground/8 hover:text-foreground data-[active=true]:bg-primary/10 data-[active=true]:font-semibold data-[active=true]:text-foreground [&_svg]:text-muted-foreground data-[active=true]:[&_svg]:text-primary";

const subLinkClassName = cn(linkClassName, "py-2 text-[13px]");

export const AdminNav = (props: { inboxCount: number }) => {
  const { inboxCount } = props;
  const organization = useSidebarOrganization();

  return (
    <nav className="grid items-start gap-0.5">
      <SidebarItem>
        <SidebarLink href="/admin" className={linkClassName}>
          <InboxIcon className="size-4" />
          Inbox
          {inboxCount > 0 ? (
            <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground tabular-nums">
              {inboxCount}
            </span>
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
              <nav className="my-1 ml-[22px] grid gap-0.5 border-l pl-3">
                <span className="truncate px-2.5 py-1.5 text-xs font-semibold text-muted-foreground">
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
