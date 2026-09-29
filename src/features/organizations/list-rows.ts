import { newestFirst } from "@/components/admin/list";
import {
  getOrganizationById,
  getOrganizationsByStripeCustomerIdMap,
} from "@/features/organizations/db";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";

export const customerFilterFor = async (organizationId: string | undefined) => {
  if (!organizationId) {
    return { customerId: undefined };
  }

  const organization = await getOrganizationById(organizationId);

  return organization?.stripeCustomerId
    ? { customerId: organization.stripeCustomerId }
    : null;
};

export const toListRows = async <
  Item extends { id: string; customerId: string | null; createdAt: number },
>(
  items: Item[],
  resource: "quotes" | "invoices",
) => {
  const organizations = await getOrganizationsByStripeCustomerIdMap(
    items.flatMap((item) => (item.customerId ? [item.customerId] : [])),
  );

  return newestFirst(items).map((item) => {
    const organization = item.customerId
      ? organizations.get(item.customerId)
      : undefined;

    return {
      ...item,
      organization: organization
        ? {
            id: organization.id,
            name: organization.name,
            href: `/admin/organizations/${organization.id}`,
          }
        : null,
      dashboardUrl: stripeDashboardUrl(resource, item.id),
    };
  });
};
