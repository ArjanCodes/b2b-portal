import { ObjectId } from "bson";
import {
  searchOrganizations,
  updateOrganizationById,
} from "@/features/organizations/db";

export const addCreatedAtToOrganizations = async () => {
  const organizations = await searchOrganizations({});

  for (const organization of organizations) {
    const createdAt = new ObjectId(organization.id).getTimestamp();

    await updateOrganizationById(organization.id, {
      createdAt,
    });
  }
};
