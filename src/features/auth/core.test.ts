import { describe, expect, it } from "vitest";
import { acceptInvitation } from "@/features/auth/core";
import { db, seedOrganization, seedUser } from "../../../tests/helpers/unit";

describe("acceptInvitation", () => {
  it("keeps the invitation intact when the user cannot be created", async () => {
    const organization = await seedOrganization();
    await seedUser({
      organizationId: organization.id,
      email: "invitee@example.com",
    });
    const invitation = await db.invitation.create({
      data: {
        organizationId: organization.id,
        email: "invitee@example.com",
        name: "Invitee",
        code: "ABCD2345",
        role: "ADMIN",
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await expect(
      acceptInvitation({
        email: "invitee@example.com",
        password: "secret-password",
        code: "ABCD2345",
      }),
    ).rejects.toThrow();

    expect(
      await db.invitation.findUnique({ where: { id: invitation.id } }),
    ).toMatchObject({ status: "PENDING" });
    expect(await db.user.count()).toBe(1);
  });
});
