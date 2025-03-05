import {
  searchOrganizations,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { ObjectId } from "bson";

export const addCreatedAtToOrganizations = async () => {
  const organizations = await searchOrganizations({});

  for (const organization of organizations) {
    const createdAt = new ObjectId(organization.id).getTimestamp();

    await updateOrganizationById(organization.id, {
      createdAt,
    });
  }
};
