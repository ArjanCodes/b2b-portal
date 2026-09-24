import { cache } from "react";
import { toInvoiceView } from "@/features/billing/core";
import {
  getDraftInvoices,
  getInvoicesByCustomerId,
} from "@/features/billing/stripe";
import {
  buildInbox,
  type Inbox,
  type InboxOrganization,
} from "@/features/inbox/core";
import {
  getOrganizationsByStatus,
  getOrganizationsByStripeCustomerIds,
} from "@/features/organizations/db";
import { toQuoteView } from "@/features/quotes/core";
import { listOpenQuotes, listQuotes } from "@/features/quotes/stripe";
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
    getDraftInvoices().then((invoices) => invoices.map(toInvoiceView)),
    listOpenQuotes().then((quotes) => quotes.map(toQuoteView)),
  ]);
  const customerIds = [
    ...new Set(
      [...draftInvoices, ...openQuotes].flatMap((item) =>
        item.customerId ? [item.customerId] : [],
      ),
    ),
  ];
  const organizations = customerIds.length
    ? await getOrganizationsByStripeCustomerIds(customerIds)
    : [];

  return {
    draftInvoices,
    openQuotes,
    organizationsByCustomerId: new Map(
      organizations.flatMap((organization) =>
        organization.stripeCustomerId
          ? [[organization.stripeCustomerId, organization] as const]
          : [],
      ),
    ),
  };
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
    getInvoicesByCustomerId(stripeCustomerId, {
      status: "draft",
      limit: 100,
    }).then(({ data }) => data.map(toInvoiceView)),
    listQuotes({
      customer: stripeCustomerId,
      status: "open",
      limit: 100,
      expand: ["data.line_items"],
    }).then(({ data }) => data.map(toQuoteView)),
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
    getOrganizationsByStatus("PENDING"),
    loadStripeInboxCount(),
  ]);

  return pendingOrganizations.length + stripeInboxCount;
});
