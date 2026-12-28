import { cache } from "react";
import { toInvoiceView } from "@/features/billing/core";
import { listInvoices } from "@/features/billing/stripe";
import {
  buildInbox,
  type Inbox,
  type InboxOrganization,
} from "@/features/inbox/core";
import {
  countOrganizationsByStatus,
  getOrganizationsByStatus,
  getOrganizationsByStripeCustomerIdMap,
} from "@/features/organizations/db";
import { toQuoteView } from "@/features/quotes/core";
import { listQuotes } from "@/features/quotes/stripe";
import { logger } from "@/lib/helpers/logger";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";

const COUNT_TTL_MS = 60 * 1000;

const withDashboardUrls = (
  inbox: Pick<Inbox, "draftInvoices" | "openQuotes">,
) => ({
  draftInvoices: inbox.draftInvoices.map((row) => ({
    ...row,
    dashboardUrl: stripeDashboardUrl("invoices", row.id),
  })),
  openQuotes: inbox.openQuotes.map((row) => ({
    ...row,
    dashboardUrl: stripeDashboardUrl("quotes", row.id),
  })),
});

const loadStripeItems = async () => {
  const [draftInvoices, openQuotes] = await Promise.all([
    listInvoices({ status: "draft" }).then((invoices) =>
      invoices.map(toInvoiceView),
    ),
    listQuotes({ status: "open" }).then((quotes) => quotes.map(toQuoteView)),
  ]);
  const organizationsByCustomerId = await getOrganizationsByStripeCustomerIdMap(
    [...draftInvoices, ...openQuotes].flatMap((item) =>
      item.customerId ? [item.customerId] : [],
    ),
  );

  return { draftInvoices, openQuotes, organizationsByCustomerId };
};

export const loadInbox = cache(async () => {
  const [pendingOrganizations, stripeItems] = await Promise.all([
    getOrganizationsByStatus("PENDING"),
    loadStripeItems(),
  ]);

  const inbox = buildInbox({
    pendingOrganizations: pendingOrganizations.map((organization) => ({
      id: organization.id,
      name: organization.name,
      adminEmail: organization.users[0]?.email ?? null,
      country: organization.billingAddress.country,
      createdAt: organization.createdAt,
    })),
    ...stripeItems,
    now: new Date(),
  });

  for (const id of inbox.orphanInvoiceIds) {
    logger.warning(`Draft invoice ${id} has no matching organization`);
  }

  for (const id of inbox.orphanQuoteIds) {
    logger.warning(`Quote ${id} has no matching organization`);
  }

  return { ...inbox, ...withDashboardUrls(inbox) };
});

export type LoadedInbox = Awaited<ReturnType<typeof loadInbox>>;

export const loadOrganizationOpenItems = async (
  organization: InboxOrganization & { stripeCustomerId: string | null },
) => {
  const { stripeCustomerId } = organization;

  if (!stripeCustomerId) {
    return { draftInvoices: [], openQuotes: [] };
  }

  const [draftInvoices, openQuotes] = await Promise.all([
    listInvoices({ status: "draft", customerId: stripeCustomerId }).then(
      (invoices) => invoices.map(toInvoiceView),
    ),
    listQuotes({ status: "open", customerId: stripeCustomerId }).then(
      (quotes) => quotes.map(toQuoteView),
    ),
  ]);

  const inbox = buildInbox({
    pendingOrganizations: [],
    draftInvoices,
    openQuotes,
    organizationsByCustomerId: new Map([
      [stripeCustomerId, { id: organization.id, name: organization.name }],
    ]),
    now: new Date(),
  });

  return withDashboardUrls(inbox);
};

export type OrganizationOpenItems = Awaited<
  ReturnType<typeof loadOrganizationOpenItems>
>;

let stripeInboxCountMemo: { value: number; expiresAt: number } | null = null;

export const resetInboxCountMemo = () => {
  stripeInboxCountMemo = null;
};

const loadStripeInboxCount = async () => {
  if (stripeInboxCountMemo && stripeInboxCountMemo.expiresAt > Date.now()) {
    return stripeInboxCountMemo.value;
  }

  const { total } = buildInbox({
    pendingOrganizations: [],
    ...(await loadStripeItems()),
    now: new Date(),
  });
  stripeInboxCountMemo = {
    value: total,
    expiresAt: Date.now() + COUNT_TTL_MS,
  };

  return total;
};

export const loadInboxCount = cache(async () => {
  const [pendingOrganizations, stripeInboxCount] = await Promise.all([
    countOrganizationsByStatus("PENDING"),
    loadStripeInboxCount(),
  ]);

  return pendingOrganizations + stripeInboxCount;
});
