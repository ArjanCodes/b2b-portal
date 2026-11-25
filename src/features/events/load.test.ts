import { describe, expect, it, vi } from "vitest";
import { loadRecentActivity } from "@/features/events/load";
import { db, seedOrganization, seedUser } from "../../../tests/helpers/unit";

describe("loadRecentActivity", () => {
  it("looks up actor names in one batched query", async () => {
    const organization = await seedOrganization();
    const first = await seedUser({ organizationId: organization.id });
    const second = await seedUser({ organizationId: organization.id });
    for (const actorUserId of [first.id, second.id, first.id, second.id]) {
      await db.event.create({
        data: {
          type: "organization_approved",
          organizationId: organization.id,
          actorUserId,
          payload: {
            type: "organization_approved",
            organizationName: organization.name,
          },
        },
      });
    }
    const findMany = vi.spyOn(db.user, "findMany");

    const rows = await loadRecentActivity();

    expect(rows).toHaveLength(4);
    expect(findMany).toHaveBeenCalledTimes(1);
  });
});
