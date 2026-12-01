import { describe, expect, it } from "vitest";
import { loadRecentActivity } from "@/features/events/load";
import { db, seedOrganization, seedUser } from "../../../tests/helpers/unit";

describe("loadRecentActivity", () => {
  it("names the user who acted on each event", async () => {
    const organization = await seedOrganization();
    const ada = await seedUser({
      organizationId: organization.id,
      name: "Ada",
    });
    const sam = await seedUser({
      organizationId: organization.id,
      name: "Sam",
    });
    for (const actorUserId of [ada.id, sam.id]) {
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

    const rows = await loadRecentActivity();

    expect(rows.map((row) => row.actorName).sort()).toEqual(["Ada", "Sam"]);
  });
});
