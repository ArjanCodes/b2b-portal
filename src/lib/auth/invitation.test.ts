import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateInvitation, INVITATION_TTL_DAYS } from "@/lib/auth/invitation";
import { db, seedOrganization } from "../../../tests/helpers/unit";

const TTL_MS = INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000;

let args: {
  name: string;
  email: string;
  role: "USER";
  organizationId: string;
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"));
  const organization = await seedOrganization();
  args = {
    name: "John Doe",
    email: "john@example.com",
    role: "USER",
    organizationId: organization.id,
  };
});

afterEach(() => {
  vi.useRealTimers();
});

const stored = () => db.invitation.findMany();

describe("generateInvitation", () => {
  it("creates a pending invitation that expires after the TTL", async () => {
    const invitation = await generateInvitation(args);

    expect(invitation.code).toHaveLength(8);
    expect(await stored()).toEqual([
      expect.objectContaining({
        email: "john@example.com",
        name: "John Doe",
        organizationId: args.organizationId,
        role: "USER",
        status: "PENDING",
        code: invitation.code,
        expiresAt: new Date(Date.now() + TTL_MS),
      }),
    ]);
  });

  it("reuses the invitation until its TTL runs out", async () => {
    const first = await generateInvitation(args);
    vi.setSystemTime(Date.now() + TTL_MS - 1000);

    const again = await generateInvitation(args);

    expect(again.code).toBe(first.code);
    expect(await stored()).toHaveLength(1);
  });

  it("replaces the invitation once its TTL has run out", async () => {
    const first = await generateInvitation(args);
    vi.setSystemTime(Date.now() + TTL_MS + 1000);

    const fresh = await generateInvitation(args);

    expect(fresh.code).not.toBe(first.code);
    expect((await stored()).map((invitation) => invitation.code)).toEqual([
      fresh.code,
    ]);
  });
});
