import { Currency, type Organization } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  inviteMemberAction,
  reinviteOrganizationMemberAction,
  removeOrganizationMemberAction,
  setOrganizationCurrencyAction,
  uninviteOrganizationMemberAction,
  updateOrganizationAction,
} from "@/features/organizations/actions/members";
import {
  db,
  fake,
  seedOrganization,
  seedPricedCourse,
  seedUser,
  signInAs,
  signInAsMember,
} from "../../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../../tests/helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const storedCurrency = async (organization: Organization) =>
  (await db.organization.findUniqueOrThrow({ where: { id: organization.id } }))
    .currency;

describe("setOrganizationCurrencyAction", () => {
  it("switches the currency when nothing blocks it", async () => {
    const { organization } = await signInAsMember();

    const result = await setOrganizationCurrencyAction({
      currency: Currency.usd,
    });

    expect(result).toEqual({ data: { currency: Currency.usd } });
    expect(await storedCurrency(organization)).toBe(Currency.usd);
  });

  it("refuses the switch and names the blocker while a EUR item is pending", async () => {
    const { organization } = await signInAsMember();
    const { prices } = await seedPricedCourse();
    fake.stripe.seedInvoiceItem(
      organization.stripeCustomerId ?? "",
      prices.eur,
    );

    const result = await setOrganizationCurrencyAction({
      currency: Currency.usd,
    });

    expect(result).toEqual({
      serverError:
        "A pending invoice item in EUR blocks the switch. Remove it before switching to USD.",
    });
    expect(await storedCurrency(organization)).toBe(Currency.eur);
  });

  it("rejects an unknown currency", async () => {
    const { organization } = await signInAsMember();

    const result = await setOrganizationCurrencyAction({
      currency: "gbp" as Currency,
    });

    expect(result.validationErrors).toBeDefined();
    expect(await storedCurrency(organization)).toBe(Currency.eur);
  });

  it("refuses a user whose email is not verified", async () => {
    const organization = await seedOrganization();
    await signInAs(
      await seedUser({ organizationId: organization.id, emailVerified: false }),
    );

    const result = await setOrganizationCurrencyAction({
      currency: Currency.usd,
    });

    expect(result.serverError).toBe("Email not verified");
    expect(await storedCurrency(organization)).toBe(Currency.eur);
  });
});

describe("signed-out callers", () => {
  let organization: Organization;
  const invitedEmail = "invited@example.com";

  beforeEach(async () => {
    organization = await seedOrganization();
    await seedUser({ organizationId: organization.id });
    await seedUser({ organizationId: organization.id });
    await db.invitation.create({
      data: {
        email: invitedEmail,
        role: "ADMIN",
        organizationId: organization.id,
        code: "invite-code",
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
  });

  const snapshot = async () => ({
    organization: await db.organization.findUniqueOrThrow({
      where: { id: organization.id },
    }),
    users: await db.user.findMany({ orderBy: { id: "asc" } }),
    invitations: await db.invitation.findMany({ orderBy: { id: "asc" } }),
  });

  it.each([
    [
      "inviteMemberAction",
      () =>
        inviteMemberAction({
          email: "new@example.com",
          name: "New",
          role: "ADMIN",
        }),
    ],
    [
      "removeOrganizationMemberAction",
      async () => {
        const [member] = await db.user.findMany();
        return removeOrganizationMemberAction({ memberUserId: member.id });
      },
    ],
    [
      "uninviteOrganizationMemberAction",
      () => uninviteOrganizationMemberAction({ email: invitedEmail }),
    ],
    [
      "reinviteOrganizationMemberAction",
      () => reinviteOrganizationMemberAction({ email: invitedEmail }),
    ],
    [
      "updateOrganizationAction",
      () => updateOrganizationAction({ organizationName: "Hijacked" }),
    ],
    [
      "setOrganizationCurrencyAction",
      () => setOrganizationCurrencyAction({ currency: Currency.usd }),
    ],
  ])("%s is refused and changes nothing", async (_name, run) => {
    const before = await snapshot();

    const result = await run();

    expect(result.serverError).toBe("Unauthorized");
    expect(await snapshot()).toEqual(before);
    expect(fake.scaleway.emails()).toEqual([]);
  });
});
