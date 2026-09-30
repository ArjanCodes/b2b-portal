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
import { useSidebarOrganization } from "./organization-context";

const NavGroup = (props: { label: string; children: React.ReactNode }) => (
  <nav className="grid items-start px-2 text-sm font-medium md:px-4">
    <h3 className="py-2 text-xs font-semibold text-muted-foreground">
      {props.label}
    </h3>
    {props.children}
  </nav>
);

export const AdminNav = (props: { inboxCount: number }) => {
  const { inboxCount } = props;
  const organization = useSidebarOrganization();

  return (
    <div className="grid gap-8">
      <NavGroup label="Admin">
        <SidebarItem>
          <SidebarLink href="/admin">
            <InboxIcon className="size-4" />
            Inbox
            {inboxCount > 0 ? (
              <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground tabular-nums">
                {inboxCount}
              </span>
            ) : null}
          </SidebarLink>
        </SidebarItem>
        <SidebarItem>
          <SidebarLink
            href="/admin/organizations"
            highlightSublinks
            isActive={organization ? false : undefined}
          >
            <Building className="size-4" />
            Organizations
          </SidebarLink>
          {organization ? (
            <nav className="my-1 ml-5 grid items-start gap-1 border-l pl-2">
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
            </nav>
          ) : null}
        </SidebarItem>
      </NavGroup>
      <NavGroup label="Sales">
        <SidebarItem>
          <SidebarLink href="/admin/invoices" highlightSublinks>
            <ReceiptText className="size-4" />
            Invoices
          </SidebarLink>
        </SidebarItem>
        <SidebarItem>
          <SidebarLink href="/admin/quotes" highlightSublinks>
            <FileText className="size-4" />
            Quotes
          </SidebarLink>
        </SidebarItem>
      </NavGroup>
      <NavGroup label="Catalog">
        <SidebarItem>
          <SidebarLink href="/admin/courses" highlightSublinks>
            <BookOpenText className="size-4" />
            Courses
          </SidebarLink>
        </SidebarItem>
      </NavGroup>
    </div>
  );
};
