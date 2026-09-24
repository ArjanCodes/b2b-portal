import Link from "next/link";
import {
  OpenInStripe,
  ROW_GRID,
  RowAmount,
  RowOrganization,
} from "@/components/admin/list-rows";
import {
  type InboxOrganizationRow,
  STALE_AFTER_DAYS,
} from "@/features/inbox/core";
import type { LoadedInbox } from "@/features/inbox/load";
import { CancelQuote } from "@/features/quotes/components/cancel-quote";
import { formatUnixDateLong } from "@/lib/helpers/date";
import { cn } from "@/lib/utils";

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

export const InvoiceRow = (props: {
  row: LoadedInbox["draftInvoices"][number];
}) => {
  const { row } = props;

  return (
    <li className={ROW_GRID}>
      <RowOrganization
        organization={{ name: row.organizationName, href: row.href }}
        detail={row.lineSummary}
      />
      <RowAmount amount={row.amountTotal} currency={row.currency} />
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

export const QuoteRow = (props: { row: LoadedInbox["openQuotes"][number] }) => {
  const { row } = props;

  return (
    <li className={ROW_GRID}>
      <RowOrganization
        organization={{ name: row.organizationName, href: row.href }}
        detail={row.lineSummary}
      />
      <RowAmount
        amount={row.amountTotal}
        currency={row.currency}
        caption={`Expires ${formatUnixDateLong(row.expiresAt)}`}
      />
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

export const InboxGroup = (props: {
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
