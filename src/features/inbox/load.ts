import { cache } from "react";
import { toInvoiceView } from "@/features/billing/core";
import { getDraftInvoices } from "@/features/billing/stripe";
import { buildInbox } from "@/features/inbox/core";
import {
  getOrganizationsByStatus,
  getOrganizationsByStripeCustomerIds,
} from "@/features/organizations/db";
import { logger } from "@/lib/helpers/logger";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";

const COUNT_TTL_MS = 60 * 1000;

const loadDraftInvoices = async () => {
  const draftInvoices = (await getDraftInvoices()).map(toInvoiceView);
  const customerIds = [
    ...new Set(
      draftInvoices.flatMap((invoice) =>
        invoice.customerId ? [invoice.customerId] : [],
      ),
    ),
  ];
  const organizations = customerIds.length
    ? await getOrganizationsByStripeCustomerIds(customerIds)
    : [];

  return {
    draftInvoices,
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
  const [pendingOrganizations, { draftInvoices, organizationsByCustomerId }] =
    await Promise.all([
      getOrganizationsByStatus("PENDING"),
      loadDraftInvoices(),
    ]);

  const inbox = buildInbox({
    pendingOrganizations: pendingOrganizations.map((organization) => ({
      id: organization.id,
      name: organization.name,
      adminEmail: organization.users[0]?.email ?? null,
      country: organization.billingAddress.country,
      createdAt: organization.createdAt,
    })),
    draftInvoices,
    organizationsByCustomerId,
    now: new Date(),
  });

  for (const id of inbox.orphanInvoiceIds) {
    logger.warning(`Draft invoice ${id} has no matching organization`);
  }

  return {
    ...inbox,
    draftInvoices: inbox.draftInvoices.map((row) => ({
      ...row,
      dashboardUrl: stripeDashboardUrl("invoices", row.id),
    })),
  };
});

export type LoadedInbox = Awaited<ReturnType<typeof loadInbox>>;

let draftInvoiceCountMemo: { value: number; expiresAt: number } | null = null;

const loadDraftInvoiceCount = async () => {
  if (draftInvoiceCountMemo && draftInvoiceCountMemo.expiresAt > Date.now()) {
    return draftInvoiceCountMemo.value;
  }

  const { draftInvoices, organizationsByCustomerId } =
    await loadDraftInvoices();
  const { total } = buildInbox({
    pendingOrganizations: [],
    draftInvoices,
    organizationsByCustomerId,
    now: new Date(),
  });
  draftInvoiceCountMemo = {
    value: total,
    expiresAt: Date.now() + COUNT_TTL_MS,
  };

  return total;
};

export const loadInboxCount = cache(async () => {
  const [pendingOrganizations, draftInvoiceCount] = await Promise.all([
    getOrganizationsByStatus("PENDING"),
    loadDraftInvoiceCount(),
  ]);

  return pendingOrganizations.length + draftInvoiceCount;
});
