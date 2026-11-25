import { describe, expect, it } from "vitest";
import { getUserByEmail } from "@/features/auth/db";
import { seedOrganization, seedUser } from "../../../tests/helpers/unit";

describe("getUserByEmail", () => {
  it("finds a stored user whatever the case of the email", async () => {
    const organization = await seedOrganization();
    const user = await seedUser({
      organizationId: organization.id,
      email: "ada@example.com",
    });

    expect(await getUserByEmail("Ada@Example.COM")).toMatchObject({
      id: user.id,
    });
  });
});
