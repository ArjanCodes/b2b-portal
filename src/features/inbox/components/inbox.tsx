import { ChevronRight, Clock } from "lucide-react";
import Link from "next/link";
import {
  ListCard,
  OpenInStripe,
  ROW,
  RowAmount,
  RowOrganization,
} from "@/components/admin/list-rows";
import { AdminPage } from "@/components/admin/page";
import { PageHeader } from "@/components/ui/page-header";
import {
  type InboxOrganizationRow,
  STALE_AFTER_DAYS,
} from "@/features/inbox/core";
import type { LoadedInbox } from "@/features/inbox/load";
import { CancelQuote } from "@/features/quotes/components/cancel-quote";
import { formatUnixDate } from "@/lib/helpers/date";
import { cn } from "@/lib/utils";

const ORGANIZATION_GRID =
  "grid-cols-[minmax(0,1fr)_auto] gap-y-1 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_minmax(0,0.8fr)_9.5rem_1.25rem]";

const ITEM_GRID =
  "grid-cols-[minmax(0,1fr)_auto] gap-y-1.5 xl:grid-cols-[minmax(0,1.3fr)_7.5rem_minmax(0,1.6fr)_9.5rem_10.75rem]";

const Age = (props: {
  age: string;
  isStale: boolean;
  staleAfterDays: number;
  className?: string;
}) => {
  const { age, isStale, staleAfterDays, className } = props;

  return (
    <span
      className={cn(
        "flex items-center gap-1.5 text-[13px] tabular-nums",
        isStale ? "font-medium text-stale" : "text-muted-foreground",
        className,
      )}
      title={isStale ? `Waiting longer than ${staleAfterDays} days` : undefined}
    >
      {isStale ? <Clock className="size-3.5" /> : null}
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
          ROW,
          ORGANIZATION_GRID,
          "focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset",
        )}
      >
        <span className="truncate text-sm font-semibold">{row.name}</span>
        <span className="order-3 truncate text-[13px] text-secondary-foreground xl:order-none">
          {row.adminEmail}
        </span>
        <span className="order-4 truncate text-right text-[13px] text-muted-foreground xl:order-none xl:text-left">
          {row.country}
        </span>
        <Age
          className="order-2 justify-self-end xl:order-none xl:justify-self-auto"
          age={row.age}
          isStale={row.isStale}
          staleAfterDays={STALE_AFTER_DAYS.organization}
        />
        <ChevronRight className="hidden size-4 text-muted-foreground xl:block" />
      </Link>
    </li>
  );
};

const Lead = (props: {
  lead?: string;
  organizationName: string;
  href: string;
}) =>
  props.lead ? (
    <span className="text-sm font-semibold">{props.lead}</span>
  ) : (
    <RowOrganization
      organization={{ name: props.organizationName, href: props.href }}
    />
  );

const ITEM_AMOUNT = "text-right xl:text-left";
const ITEM_SUMMARY = "order-3 col-span-2 xl:order-none xl:col-span-1";
const ITEM_AGE = "order-4 xl:order-none";
const ITEM_ACTIONS = "order-5 flex justify-end gap-0.5 xl:order-none";

export const InvoiceRow = (props: {
  row: LoadedInbox["draftInvoices"][number];
  lead?: string;
}) => {
  const { row, lead } = props;

  return (
    <li className={cn(ROW, ITEM_GRID)}>
      <Lead
        lead={lead}
        organizationName={row.organizationName}
        href={row.href}
      />
      <RowAmount
        amount={row.amountTotal}
        currency={row.currency}
        className={ITEM_AMOUNT}
      />
      <span
        className={cn(
          "truncate text-[13px] text-secondary-foreground",
          ITEM_SUMMARY,
        )}
      >
        {row.lineSummary}
      </span>
      <Age
        className={ITEM_AGE}
        age={row.age}
        isStale={row.isStale}
        staleAfterDays={STALE_AFTER_DAYS.invoice}
      />
      <div className={ITEM_ACTIONS}>
        <OpenInStripe href={row.dashboardUrl} />
      </div>
    </li>
  );
};

export const QuoteRow = (props: {
  row: LoadedInbox["openQuotes"][number];
  lead?: string;
}) => {
  const { row, lead } = props;

  return (
    <li className={cn(ROW, ITEM_GRID)}>
      <Lead
        lead={lead}
        organizationName={row.organizationName}
        href={row.href}
      />
      <RowAmount
        amount={row.amountTotal}
        currency={row.currency}
        className={ITEM_AMOUNT}
      />
      <div className={cn("min-w-0", ITEM_SUMMARY)}>
        <p className="truncate text-[13px] text-secondary-foreground">
          {row.lineSummary}
        </p>
        <p className="text-xs text-muted-foreground">
          Expires {formatUnixDate(row.expiresAt)}
        </p>
      </div>
      <Age
        className={ITEM_AGE}
        age={row.age}
        isStale={row.isStale}
        staleAfterDays={STALE_AFTER_DAYS.quote}
      />
      <div className={ITEM_ACTIONS}>
        <CancelQuote
          organizationId={row.organizationId}
          organizationName={row.organizationName}
          quoteId={row.id}
          number={row.number}
        />
        <OpenInStripe href={row.dashboardUrl} />
      </div>
    </li>
  );
};

export const InboxGroup = (props: {
  title: string;
  count: number;
  hint?: string;
  children: React.ReactNode;
}) => {
  const { title, count, hint, children } = props;

  if (count === 0) {
    return null;
  }

  return (
    <ListCard title={title} count={count} hint={hint}>
      {children}
    </ListCard>
  );
};

export const Inbox = (props: {
  inbox: LoadedInbox;
  children?: React.ReactNode;
}) => {
  const { inbox, children } = props;

  return (
    <AdminPage>
      <PageHeader
        title="Inbox"
        description="Open work across every organization. Items disappear once handled."
      />
      {inbox.total === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nothing to review
        </div>
      ) : (
        <>
          <InboxGroup
            title="Awaiting review"
            count={inbox.awaitingReview.length}
            hint="Signed up and waiting for activation"
          >
            {inbox.awaitingReview.map((row) => (
              <OrganizationRow key={row.id} row={row} />
            ))}
          </InboxGroup>
          <InboxGroup
            title="Draft invoices"
            count={inbox.draftInvoices.length}
            hint="Finalize in Stripe"
          >
            {inbox.draftInvoices.map((row) => (
              <InvoiceRow key={row.id} row={row} />
            ))}
          </InboxGroup>
          <InboxGroup
            title="Open quotes"
            count={inbox.openQuotes.length}
            hint="Waiting on the customer"
          >
            {inbox.openQuotes.map((row) => (
              <QuoteRow key={row.id} row={row} />
            ))}
          </InboxGroup>
        </>
      )}
      {children}
    </AdminPage>
  );
};
