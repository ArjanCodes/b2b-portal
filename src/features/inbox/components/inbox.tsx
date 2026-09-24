import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  type Inbox as InboxData,
  type InboxOrganizationRow,
  STALE_AFTER_DAYS,
} from "@/features/inbox/core";
import { cn } from "@/lib/utils";

const OrganizationRow = (props: { row: InboxOrganizationRow }) => {
  const { row } = props;

  return (
    <li>
      <Link
        href={row.href}
        className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{row.name}</p>
          {row.adminEmail ? (
            <p className="truncate text-sm text-muted-foreground">
              {row.adminEmail}
            </p>
          ) : null}
        </div>
        <span className="text-sm text-muted-foreground">{row.country}</span>
        <span
          className={cn(
            "text-sm tabular-nums",
            row.isStale && "font-medium text-destructive",
          )}
          title={
            row.isStale
              ? `Waiting longer than ${STALE_AFTER_DAYS.organization} days`
              : undefined
          }
        >
          {row.age}
        </span>
      </Link>
    </li>
  );
};

export const Inbox = (props: { inbox: InboxData }) => {
  const { inbox } = props;

  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>Admin</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Inbox</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
      {inbox.total === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nothing to review
        </div>
      ) : (
        <section className="grid gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Awaiting review ({inbox.awaitingReview.length})
          </h2>
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {inbox.awaitingReview.map((row) => (
              <OrganizationRow key={row.id} row={row} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
