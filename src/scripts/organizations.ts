import { ObjectId } from "bson";
import {
  getOrganizations,
  updateOrganizationById,
} from "@/features/organizations/db";

export const addCreatedAtToOrganizations = async () => {
  const organizations = await getOrganizations();

  for (const organization of organizations) {
    const createdAt = new ObjectId(organization.id).getTimestamp();

    await updateOrganizationById(organization.id, {
      createdAt,
    });
  }
};
