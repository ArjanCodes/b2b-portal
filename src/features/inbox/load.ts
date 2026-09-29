import { cache } from "react";
import { buildInbox } from "@/features/inbox/core";
import { getOrganizationsByStatus } from "@/features/organizations/db";

export const loadInbox = cache(async () => {
  const organizations = await getOrganizationsByStatus("PENDING");

  return buildInbox({
    pendingOrganizations: organizations.map((organization) => ({
      id: organization.id,
      name: organization.name,
      adminEmail: organization.users[0]?.email ?? null,
      country: organization.billingAddress.country,
      createdAt: organization.createdAt,
    })),
    now: new Date(),
  });
});
