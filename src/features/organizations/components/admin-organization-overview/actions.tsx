"use client";

import type { Course } from "@prisma/client";
import { ChevronDownIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateEmptySeats } from "@/features/organizations/components/admin-org-seats/create";
import { SendInviteToAdmin } from "@/features/organizations/components/admin-send-invite";
import { CreateQuote } from "@/features/quotes/components/create";
import { ImpersonateAdmin } from "./impersonate-admin";

type Props = {
  organizationId: string;
  adminUser: { id: string; email: string } | null;
  courses: Course[];
  activate: ReactNode;
};

export const OverviewActions = (props: Props) => {
  const { organizationId, adminUser, courses, activate } = props;

  const [inviteOpen, setInviteOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);

  return (
    <div className="ml-auto flex flex-wrap items-center gap-2">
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
        <DropdownMenuContent align="start">
          {adminUser ? (
            <DropdownMenuItem onSelect={() => setInviteOpen(true)}>
              Invite user
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => setQuoteOpen(true)}>
            Create quote
          </DropdownMenuItem>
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
        courses={courses.filter((course) => !course.archived)}
        open={quoteOpen}
        onOpenChange={setQuoteOpen}
      />
    </div>
  );
};
