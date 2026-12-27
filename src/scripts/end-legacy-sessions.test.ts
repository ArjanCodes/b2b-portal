import { ObjectId } from "bson";
import { describe, expect, it, vi } from "vitest";
import { startSession } from "@/lib/auth/session";
import { db, seedOrganization, seedUser } from "../../tests/helpers/unit";
import { endLegacySessions } from "./end-legacy-sessions";

vi.mock("next/headers", () => import("../../tests/helpers/next-headers"));

const seedLegacyAndCurrentSessions = async () => {
  const organization = await seedOrganization();
  const user = await seedUser({ organizationId: organization.id });
  await db.$runCommandRaw({
    insert: "sessions",
    documents: [
      {
        _id: { $oid: new ObjectId().toHexString() },
        userId: { $oid: user.id },
        expiresAt: { $date: new Date(Date.now() + 60_000).toISOString() },
        twoFactorVerified: true,
      },
    ],
  });
  return startSession(user.id);
};

const countSessions = async () =>
  ((await db.$runCommandRaw({ count: "sessions" })) as { n: number }).n;

describe("endLegacySessions", () => {
  it("deletes only sessions from before tokens were hashed", async () => {
    const current = await seedLegacyAndCurrentSessions();

    await endLegacySessions(false);

    expect(await countSessions()).toBe(1);
    expect(
      await db.session.findUnique({ where: { id: current.id } }),
    ).not.toBeNull();
  });

  it("deletes nothing in a dry run", async () => {
    await seedLegacyAndCurrentSessions();

    await endLegacySessions(true);

    expect(await countSessions()).toBe(2);
  });
});
