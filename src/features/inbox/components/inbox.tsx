import { ExternalLink } from "lucide-react";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { CancelQuote } from "@/features/inbox/components/cancel-quote";
import {
  type InboxOrganizationRow,
  STALE_AFTER_DAYS,
} from "@/features/inbox/core";
import type { LoadedInbox } from "@/features/inbox/load";
import { formatUnixDateLong } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";

const ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto_auto_12.5rem] items-center gap-4 px-4 py-3";

const Age = (props: {
  age: string;
  isStale: boolean;
  staleAfterDays: number;
}) => {
  const { age, isStale, staleAfterDays } = props;

  return (
    <span
      className={cn(
        "text-sm tabular-nums",
        isStale && "font-medium text-destructive",
      )}
      title={isStale ? `Waiting longer than ${staleAfterDays} days` : undefined}
    >
      {age}
    </span>
  );
};

const OrganizationRow = (props: { row: InboxOrganizationRow }) => {
  const { row } = props;

  return (
    <li>
      <Link
        href={row.href}
        className={cn(
          ROW_GRID,
          "transition-colors hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
        )}
      >
        <div className="min-w-0">
          <p className="truncate font-medium">{row.name}</p>
          {row.adminEmail ? (
            <p className="truncate text-sm text-muted-foreground">
              {row.adminEmail}
            </p>
          ) : null}
        </div>
        <span className="text-sm text-muted-foreground">{row.country}</span>
        <Age
          age={row.age}
          isStale={row.isStale}
          staleAfterDays={STALE_AFTER_DAYS.organization}
        />
        <div className="flex justify-end" />
      </Link>
    </li>
  );
};

const OpenInStripe = (props: { href: string }) => (
  <Button asChild size="sm" variant="outline">
    <a href={props.href} target="_blank" rel="noreferrer">
      <ExternalLink className="size-3.5" />
      Open in Stripe
    </a>
  </Button>
);

const InvoiceRow = (props: { row: LoadedInbox["draftInvoices"][number] }) => {
  const { row } = props;

  return (
    <li className={ROW_GRID}>
      <div className="min-w-0">
        <Link
          href={row.href}
          className="block truncate font-medium hover:underline"
        >
          {row.organizationName}
        </Link>
        <p className="truncate text-sm text-muted-foreground">
          {row.lineSummary}
        </p>
      </div>
      <span className="text-sm text-muted-foreground tabular-nums">
        {formatCurrencyFromCents(row.amountTotal, row.currency)}
      </span>
      <Age
        age={row.age}
        isStale={row.isStale}
        staleAfterDays={STALE_AFTER_DAYS.invoice}
      />
      <div className="flex justify-end">
        <OpenInStripe href={row.dashboardUrl} />
      </div>
    </li>
  );
};

const QuoteRow = (props: { row: LoadedInbox["openQuotes"][number] }) => {
  const { row } = props;

  return (
    <li className={ROW_GRID}>
      <div className="min-w-0">
        <Link
          href={row.href}
          className="block truncate font-medium hover:underline"
        >
          {row.organizationName}
        </Link>
        <p className="truncate text-sm text-muted-foreground">
          {row.lineSummary}
        </p>
      </div>
      <div>
        <p className="text-sm text-muted-foreground tabular-nums">
          {formatCurrencyFromCents(row.amountTotal, row.currency)}
        </p>
        <p className="text-xs text-muted-foreground">
          Expires {formatUnixDateLong(row.expiresAt)}
        </p>
      </div>
      <Age
        age={row.age}
        isStale={row.isStale}
        staleAfterDays={STALE_AFTER_DAYS.quote}
      />
      <div className="flex justify-end gap-2">
        <OpenInStripe href={row.dashboardUrl} />
        <CancelQuote
          organizationId={row.organizationId}
          organizationName={row.organizationName}
          quoteId={row.id}
          number={row.number}
        />
      </div>
    </li>
  );
};

const InboxGroup = (props: {
  title: string;
  count: number;
  children: React.ReactNode;
}) => {
  const { title, count, children } = props;

  if (count === 0) {
    return null;
  }

  return (
    <section className="grid gap-2">
      <h2 className="text-sm font-semibold text-muted-foreground">
        {title} ({count})
      </h2>
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        {children}
      </ul>
    </section>
  );
};

export const Inbox = (props: { inbox: LoadedInbox }) => {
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
        <>
          <InboxGroup
            title="Awaiting review"
            count={inbox.awaitingReview.length}
          >
            {inbox.awaitingReview.map((row) => (
              <OrganizationRow key={row.id} row={row} />
            ))}
          </InboxGroup>
          <InboxGroup title="Draft invoices" count={inbox.draftInvoices.length}>
            {inbox.draftInvoices.map((row) => (
              <InvoiceRow key={row.id} row={row} />
            ))}
          </InboxGroup>
          <InboxGroup title="Open quotes" count={inbox.openQuotes.length}>
            {inbox.openQuotes.map((row) => (
              <QuoteRow key={row.id} row={row} />
            ))}
          </InboxGroup>
        </>
      )}
    </div>
  );
};
