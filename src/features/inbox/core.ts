import type { InvoiceView } from "@/features/billing/core";
import type { QuoteView } from "@/features/quotes/core";

export const STALE_AFTER_DAYS = {
  organization: 3,
  quote: 7,
  invoice: 7,
} as const;

export type PendingOrganization = {
  id: string;
  name: string;
  adminEmail: string | null;
  country: string;
  createdAt: Date | null;
};

export type InboxOrganizationRow = {
  id: string;
  name: string;
  adminEmail: string | null;
  country: string;
  age: string;
  isStale: boolean;
  href: string;
};

export type InboxInvoiceRow = {
  id: string;
  organizationId: string;
  organizationName: string;
  amountTotal: number;
  currency: string;
  lineSummary: string;
  age: string;
  isStale: boolean;
  href: string;
};

export type InboxQuoteRow = {
  id: string;
  number: string;
  organizationId: string;
  organizationName: string;
  amountTotal: number;
  currency: string;
  lineSummary: string;
  expiresAt: number;
  age: string;
  isStale: boolean;
  href: string;
};

export type InboxOrganization = {
  id: string;
  name: string;
};

export type Inbox = {
  awaitingReview: InboxOrganizationRow[];
  draftInvoices: InboxInvoiceRow[];
  orphanInvoiceIds: string[];
  openQuotes: InboxQuoteRow[];
  orphanQuoteIds: string[];
  total: number;
};

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const AGE_UNITS = [
  { unit: "week", milliseconds: WEEK },
  { unit: "day", milliseconds: DAY },
  { unit: "hour", milliseconds: HOUR },
  { unit: "minute", milliseconds: MINUTE },
] as const satisfies {
  unit: Intl.RelativeTimeFormatUnit;
  milliseconds: number;
}[];

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

const formatAge = (elapsed: number) => {
  const { unit, milliseconds } =
    AGE_UNITS.find((candidate) => elapsed >= candidate.milliseconds) ??
    AGE_UNITS[AGE_UNITS.length - 1];

  return relativeTime.format(-Math.floor(elapsed / milliseconds), unit);
};

export const formatCountry = (country: string) => {
  if (!/^[A-Za-z]{2}$/.test(country)) {
    return country;
  }

  return regionNames.of(country.toUpperCase()) ?? country;
};

const SECOND = 1000;

const byOldestFirst = (a: PendingOrganization, b: PendingOrganization) => {
  if (!a.createdAt) return b.createdAt ? 1 : 0;
  if (!b.createdAt) return -1;
  return a.createdAt.getTime() - b.createdAt.getTime();
};

const toOrganizationRow = (
  organization: PendingOrganization,
  now: Date,
): InboxOrganizationRow => {
  const elapsed = organization.createdAt
    ? now.getTime() - organization.createdAt.getTime()
    : null;

  return {
    id: organization.id,
    name: organization.name,
    adminEmail: organization.adminEmail,
    country: formatCountry(organization.country),
    age: elapsed === null ? "unknown" : formatAge(elapsed),
    isStale: elapsed !== null && elapsed > STALE_AFTER_DAYS.organization * DAY,
    href: `/admin/organizations/${organization.id}`,
  };
};

type StripeItem = { id: string; customerId: string | null; createdAt: number };

type Placement = Pick<
  InboxInvoiceRow,
  "organizationId" | "organizationName" | "age" | "isStale" | "href"
>;

const groupStripeItems = <Item extends StripeItem, Row>(
  items: Item[],
  input: {
    organizationsByCustomerId: Map<string, InboxOrganization>;
    now: Date;
    staleAfterDays: number;
    toRow: (item: Item, placement: Placement) => Row;
  },
) => {
  const rows: Row[] = [];
  const orphanIds: string[] = [];

  for (const item of items.toSorted((a, b) => a.createdAt - b.createdAt)) {
    const organization = item.customerId
      ? input.organizationsByCustomerId.get(item.customerId)
      : undefined;

    if (!organization) {
      orphanIds.push(item.id);
      continue;
    }

    const elapsed = input.now.getTime() - item.createdAt * SECOND;

    rows.push(
      input.toRow(item, {
        organizationId: organization.id,
        organizationName: organization.name,
        age: formatAge(elapsed),
        isStale: elapsed > input.staleAfterDays * DAY,
        href: `/admin/organizations/${organization.id}`,
      }),
    );
  }

  return { rows, orphanIds };
};

export const buildInbox = (input: {
  pendingOrganizations: PendingOrganization[];
  draftInvoices: InvoiceView[];
  openQuotes: QuoteView[];
  organizationsByCustomerId: Map<string, InboxOrganization>;
  now: Date;
}): Inbox => {
  const awaitingReview = input.pendingOrganizations
    .toSorted(byOldestFirst)
    .map((organization) => toOrganizationRow(organization, input.now));

  const invoices = groupStripeItems(input.draftInvoices, {
    organizationsByCustomerId: input.organizationsByCustomerId,
    now: input.now,
    staleAfterDays: STALE_AFTER_DAYS.invoice,
    toRow: (invoice, placement): InboxInvoiceRow => ({
      id: invoice.id,
      amountTotal: invoice.amountTotal,
      currency: invoice.currency,
      lineSummary: invoice.lineSummary,
      ...placement,
    }),
  });

  const quotes = groupStripeItems(
    input.openQuotes.filter((quote) => quote.statusLabel === "Open"),
    {
      organizationsByCustomerId: input.organizationsByCustomerId,
      now: input.now,
      staleAfterDays: STALE_AFTER_DAYS.quote,
      toRow: (quote, placement): InboxQuoteRow => ({
        id: quote.id,
        number: quote.number,
        amountTotal: quote.amountTotal,
        currency: quote.currency,
        lineSummary: quote.lineSummary,
        expiresAt: quote.expiresAt,
        ...placement,
      }),
    },
  );

  return {
    awaitingReview,
    draftInvoices: invoices.rows,
    orphanInvoiceIds: invoices.orphanIds,
    openQuotes: quotes.rows,
    orphanQuoteIds: quotes.orphanIds,
    total: awaitingReview.length + invoices.rows.length + quotes.rows.length,
  };
};
