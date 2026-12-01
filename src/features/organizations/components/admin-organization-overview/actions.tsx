"use client";

import type { Course, Currency, OrganizationStatus } from "@prisma/client";
import {
  ChevronDownIcon,
  FilePlus2,
  MailPlus,
  Power,
  PowerOff,
  Trash2,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TaxCustomer } from "@/features/orders/core";
import { CreateEmptySeats } from "@/features/organizations/components/admin-org-seats/create";
import { ToggleOrganizationStatus } from "@/features/organizations/components/admin-organization-status";
import { SendInviteToAdmin } from "@/features/organizations/components/admin-send-invite";
import { CreateQuote } from "@/features/quotes/components/create";
import { DeleteOrganization } from "./delete-organization";
import { ImpersonateAdmin } from "./impersonate-admin";

type Props = {
  organizationId: string;
  organizationName: string;
  currency: Currency;
  discountPercentage: number | null;
  taxCustomer: TaxCustomer;
  status: OrganizationStatus;
  adminUser: { id: string; email: string } | null;
  courses: Course[];
  canDelete: boolean;
  activate: ReactNode;
};

export const OverviewActions = (props: Props) => {
  const {
    organizationId,
    organizationName,
    currency,
    discountPercentage,
    taxCustomer,
    status,
    adminUser,
    courses,
    canDelete,
    activate,
  } = props;
  const toggleStatus =
    status === "ACTIVE" || status === "DISABLED" ? status : null;

  const [inviteOpen, setInviteOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="ml-auto flex max-w-full flex-wrap items-center gap-2">
      {activate}
      {courses.length > 0 ? (
        <CreateEmptySeats
          organizationId={organizationId}
          courses={courses}
          variant="secondary"
        />
      ) : null}
      {adminUser ? <ImpersonateAdmin userId={adminUser.id} /> : null}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="gap-2 rounded-lg">
            More
            <ChevronDownIcon className="size-4 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {adminUser ? (
            <DropdownMenuItem onSelect={() => setInviteOpen(true)}>
              <MailPlus className="size-4 text-muted-foreground" />
              Invite user
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => setQuoteOpen(true)}>
            <FilePlus2 className="size-4 text-muted-foreground" />
            Create quote
          </DropdownMenuItem>
          {toggleStatus || canDelete ? <DropdownMenuSeparator /> : null}
          {toggleStatus === "ACTIVE" ? (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setStatusOpen(true)}
            >
              <PowerOff className="size-4" />
              Disable organization
            </DropdownMenuItem>
          ) : null}
          {toggleStatus === "DISABLED" ? (
            <DropdownMenuItem onSelect={() => setStatusOpen(true)}>
              <Power className="size-4 text-muted-foreground" />
              Enable organization
            </DropdownMenuItem>
          ) : null}
          {canDelete ? (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
              Delete organization
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {adminUser ? (
        <SendInviteToAdmin
          organizationId={organizationId}
          adminEmail={adminUser.email}
          open={inviteOpen}
          onOpenChange={setInviteOpen}
        />
      ) : null}
      <CreateQuote
        organizationId={organizationId}
        currency={currency}
        discountPercentage={discountPercentage}
        taxCustomer={taxCustomer}
        courses={courses.filter((course) => !course.archived)}
        open={quoteOpen}
        onOpenChange={setQuoteOpen}
      />
      {toggleStatus ? (
        <ToggleOrganizationStatus
          organizationId={organizationId}
          organizationName={organizationName}
          status={toggleStatus}
          open={statusOpen}
          onOpenChange={setStatusOpen}
        />
      ) : null}
      {canDelete ? (
        <DeleteOrganization
          organizationId={organizationId}
          organizationName={organizationName}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
        />
      ) : null}
    </div>
  );
};
