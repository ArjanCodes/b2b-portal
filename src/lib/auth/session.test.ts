import { ObjectId } from "bson";
import { describe, expect, it, vi } from "vitest";
import { getCurrentSession, startSession } from "@/lib/auth/session";
import { auth } from "@/lib/authenticator";
import { cookieJar } from "../../../tests/helpers/next-headers";
import { db, seedOrganization, seedUser } from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));

const seedSignedOutUser = async () => {
  const organization = await seedOrganization();
  return seedUser({ organizationId: organization.id });
};

const sessionCookie = () => {
  const token = cookieJar.get(auth.sessionCookieName);
  if (!token) throw new Error("Expected a session cookie");
  return token;
};

describe("session tokens", () => {
  it("signs the user in with the cookie and stores no copy of it", async () => {
    const user = await seedSignedOutUser();

    await startSession(user.id);
    const token = sessionCookie();

    expect((await getCurrentSession())?.user.id).toBe(user.id);
    const stored = await db.session.findMany();
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it("gives sessions started one after the other unrelated tokens", async () => {
    const user = await seedSignedOutUser();

    await startSession(user.id);
    const first = sessionCookie();
    await startSession(user.id);
    const second = sessionCookie();

    expect(first.slice(0, 8)).not.toBe(second.slice(0, 8));
  });

  it("does not sign in with a stored session id as the cookie", async () => {
    const user = await seedSignedOutUser();
    const session = await startSession(user.id);

    cookieJar.set(auth.sessionCookieName, session.id);

    expect(await getCurrentSession()).toBeNull();
  });

  it("does not sign in with a session from before tokens were hashed", async () => {
    const user = await seedSignedOutUser();
    const legacyId = new ObjectId();
    await db.$runCommandRaw({
      insert: "sessions",
      documents: [
        {
          _id: { $oid: legacyId.toHexString() },
          userId: { $oid: user.id },
          expiresAt: { $date: new Date(Date.now() + 60_000).toISOString() },
          twoFactorVerified: true,
        },
      ],
    });

    cookieJar.set(auth.sessionCookieName, legacyId.toHexString());

    expect(await getCurrentSession()).toBeNull();
  });
});
