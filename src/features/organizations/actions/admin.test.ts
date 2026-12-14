import {
  Currency,
  type Invitation,
  type Organization,
  type User,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  activateOrganizationsAndInviteAdminsAction,
  adminCurrencySwitchBlockerAction,
  adminReinviteUserAction,
  adminSendPasswordResetLinkAction,
  adminSetOrganizationCurrencyAction,
  adminUpdateOrganizationAction,
  adminUpdateUserAction,
  createOrganizationAction,
  createUserAction,
  deleteOrganizationAction,
  deleteUserAction,
  updateOrganizationStatusAction,
} from "@/features/organizations/actions/admin";
import {
  db,
  fake,
  seedOrganization,
  seedPricedCourse,
  seedUser,
  signInAsMember,
  signInAsSysAdmin,
} from "../../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../../tests/helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let organization: Organization;
let customerId: string;

const seedInvitation = (data: Partial<Invitation> = {}) =>
  db.invitation.create({
    data: {
      email: "joe@acme.com",
      name: "Joe",
      role: "USER",
      organizationId: organization.id,
      code: `code-${Math.random()}`,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      ...data,
    },
  });

const storedOrganization = () =>
  db.organization.findUniqueOrThrow({ where: { id: organization.id } });

beforeEach(async () => {
  await signInAsSysAdmin();
  customerId = fake.stripe.seedCustomer({ name: "Acme Corp" });
  organization = await seedOrganization({ stripeCustomerId: customerId });
});

describe("updateOrganizationStatusAction events", () => {
  const seedPendingOrganization = async () => {
    const pending = await seedOrganization({
      status: "PENDING",
      stripeCustomerId: customerId,
    });
    await seedUser({ organizationId: pending.id, role: "ADMIN" });
    return pending;
  };

  it("records one organization_approved with the sysadmin as actor on activate", async () => {
    const sysAdmin = await signInAsSysAdmin();
    const pending = await seedPendingOrganization();

    await updateOrganizationStatusAction({
      organizationId: pending.id,
      action: "activate",
    });

    expect(await db.event.findMany()).toMatchObject([
      {
        type: "organization_approved",
        organizationId: pending.id,
        actorUserId: sysAdmin.id,
        payload: { organizationName: pending.name },
      },
    ]);
  });

  it("records one organization_approved when two activations run at once", async () => {
    await signInAsSysAdmin();
    const pending = await seedPendingOrganization();
    const read = db.organization.findUnique.bind(db.organization);
    let readers = 0;
    let release: () => void = () => undefined;
    const bothHaveRead = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.spyOn(db.organization, "findUnique").mockImplementation(((
      args: Parameters<typeof read>[0],
    ) => {
      const result = read(args);
      readers += 1;
      if (readers === 2) release();
      return result.then(async (found) => {
        await bothHaveRead;
        return found;
      });
    }) as unknown as typeof read);

    await Promise.allSettled([
      updateOrganizationStatusAction({
        organizationId: pending.id,
        action: "activate",
      }),
      updateOrganizationStatusAction({
        organizationId: pending.id,
        action: "activate",
      }),
    ]);

    expect(
      await db.event.count({ where: { type: "organization_approved" } }),
    ).toBe(1);
  });

  it("records no event on disable and enable", async () => {
    await signInAsSysAdmin();
    const active = await seedOrganization({ stripeCustomerId: customerId });
    await seedUser({ organizationId: active.id, role: "ADMIN" });

    await updateOrganizationStatusAction({
      organizationId: active.id,
      action: "disable",
    });
    await updateOrganizationStatusAction({
      organizationId: active.id,
      action: "enable",
    });

    expect(
      (await db.organization.findUniqueOrThrow({ where: { id: active.id } }))
        .status,
    ).toBe("ACTIVE");
    expect(await db.event.count()).toBe(0);
  });
});

describe("adminSendPasswordResetLinkAction", () => {
  it("sends the reset link to a user of the organization", async () => {
    const user = await seedUser({ organizationId: organization.id });

    const result = await adminSendPasswordResetLinkAction({
      organizationId: organization.id,
      userId: user.id,
    });

    expect(result?.serverError).toBeUndefined();
    expect(fake.scaleway.emailsTo(user.email)).toHaveLength(1);
    expect(
      await db.passwordResetToken.count({ where: { userId: user.id } }),
    ).toBe(1);
  });

  it.each([
    ["is missing", async () => "000000000000000000000000"],
    [
      "belongs to another organization",
      async () => {
        const other = await seedOrganization();
        return (await seedUser({ organizationId: other.id })).id;
      },
    ],
    [
      "is a sys admin",
      async () =>
        (await seedUser({ organizationId: organization.id, isSysAdmin: true }))
          .id,
    ],
  ])("fails when the user %s", async (_, userId) => {
    const result = await adminSendPasswordResetLinkAction({
      organizationId: organization.id,
      userId: await userId(),
    });

    expect(result?.serverError).toBe("User not found");
    expect(fake.scaleway.emails()).toEqual([]);
    expect(await db.passwordResetToken.count()).toBe(0);
  });
});

describe("adminUpdateUserAction for users", () => {
  let user: User;

  beforeEach(async () => {
    user = await seedUser({
      organizationId: organization.id,
      email: "jane@acme.com",
      name: "Jane",
    });
  });

  const input = () => ({
    organizationId: organization.id,
    kind: "user" as const,
    id: user.id,
    name: "Jane Doe",
    email: "Jane.Doe@Acme.com",
  });

  const stored = () => db.user.findUniqueOrThrow({ where: { id: user.id } });

  it("updates the name and lowercased email", async () => {
    const result = await adminUpdateUserAction(input());

    expect(result?.data).toEqual({ invitationResent: false });
    expect(await stored()).toMatchObject({
      name: "Jane Doe",
      email: "jane.doe@acme.com",
    });
  });

  it("rejects an email another user already has", async () => {
    await seedUser({
      organizationId: organization.id,
      email: "jane.doe@acme.com",
    });

    const result = await adminUpdateUserAction(input());

    expect(result?.serverError).toBe("A user with this email already exists");
    expect(await stored()).toMatchObject({
      name: "Jane",
      email: "jane@acme.com",
    });
  });

  it("renames a user whose email is unchanged", async () => {
    const result = await adminUpdateUserAction({
      ...input(),
      email: "jane@acme.com",
    });

    expect(result?.serverError).toBeUndefined();
    expect(await stored()).toMatchObject({
      name: "Jane Doe",
      email: "jane@acme.com",
    });
  });

  it.each([
    [
      "belongs to another organization",
      async () => ({ organizationId: (await seedOrganization()).id }),
    ],
    ["is a sys admin", async () => ({ isSysAdmin: true })],
  ])("fails when the user %s", async (_, change) => {
    await db.user.update({ where: { id: user.id }, data: await change() });

    const result = await adminUpdateUserAction(input());

    expect(result?.serverError).toBe("User not found");
    expect((await stored()).name).toBe("Jane");
  });
});

describe("adminUpdateUserAction for invitations", () => {
  let invitation: Invitation;

  beforeEach(async () => {
    invitation = await seedInvitation();
  });

  const input = () => ({
    organizationId: organization.id,
    kind: "invitation" as const,
    id: invitation.id,
    name: "Joe Bloggs",
    email: "joe@acme.com",
  });

  const invitations = () =>
    db.invitation.findMany({ select: { email: true, name: true, role: true } });

  it("only renames when the email is unchanged", async () => {
    const result = await adminUpdateUserAction(input());

    expect(result?.data).toEqual({ invitationResent: false });
    expect(await invitations()).toEqual([
      { email: "joe@acme.com", name: "Joe Bloggs", role: "USER" },
    ]);
    expect(fake.scaleway.emails()).toEqual([]);
  });

  it("re-invites the new address with the old role and drops the old invitation", async () => {
    const result = await adminUpdateUserAction({
      ...input(),
      email: "joseph@acme.com",
    });

    expect(result?.data).toEqual({ invitationResent: true });
    expect(await invitations()).toEqual([
      { email: "joseph@acme.com", name: "Joe Bloggs", role: "USER" },
    ]);
    expect(fake.scaleway.emailsTo("joseph@acme.com")).toHaveLength(1);
  });

  it("keeps the old invitation when the new address is taken", async () => {
    await seedUser({ organizationId: organization.id, email: "jane@acme.com" });

    const result = await adminUpdateUserAction({
      ...input(),
      email: "jane@acme.com",
    });

    expect(result?.serverError).toBe("A user with this email already exists.");
    expect(await invitations()).toEqual([
      { email: "joe@acme.com", name: "Joe", role: "USER" },
    ]);
  });

  it.each([
    ["is missing", async () => ({ id: "000000000000000000000000" })],
    [
      "belongs to another organization",
      async () => {
        const other = await seedOrganization();
        await db.invitation.update({
          where: { id: invitation.id },
          data: { organizationId: other.id },
        });
        return {};
      },
    ],
    [
      "was accepted",
      async () => {
        await db.invitation.update({
          where: { id: invitation.id },
          data: { status: "ACCEPTED" },
        });
        return {};
      },
    ],
  ])("fails when the invitation %s", async (_, change) => {
    const result = await adminUpdateUserAction({
      ...input(),
      email: "joseph@acme.com",
      ...(await change()),
    });

    expect(result?.serverError).toBe("Invitation not found");
    expect(await invitations()).toEqual([
      { email: "joe@acme.com", name: "Joe", role: "USER" },
    ]);
    expect(fake.scaleway.emails()).toEqual([]);
  });
});

describe("createOrganizationAction currency", () => {
  const input = {
    name: "Beta Corp",
    contactPerson: { name: "Jane Doe", email: "jane@beta.com" },
    billingEmail: "billing@beta.com",
  };

  const created = () =>
    db.organization.findFirstOrThrow({ where: { name: "Beta Corp" } });

  it("stores the chosen currency", async () => {
    const result = await createOrganizationAction({
      ...input,
      currency: Currency.usd,
    });

    expect(result?.serverError).toBeUndefined();
    expect((await created()).currency).toBe(Currency.usd);
  });

  it("defaults to EUR when no currency is chosen", async () => {
    await createOrganizationAction(input);

    expect((await created()).currency).toBe(Currency.eur);
  });

  it("rejects an unknown currency", async () => {
    const result = await createOrganizationAction({
      ...input,
      currency: "gbp" as Currency,
    });

    expect(result?.validationErrors).toBeDefined();
    expect(await db.organization.count({ where: { name: "Beta Corp" } })).toBe(
      0,
    );
  });
});

describe("currency blockers", () => {
  const seedOpenEurQuote = async () => {
    const { prices } = await seedPricedCourse();
    fake.stripe.seedQuote({
      customerId,
      status: "open",
      lines: [{ priceId: prices.eur, quantity: 1 }],
    });
  };

  describe("adminUpdateOrganizationAction", () => {
    const input = () => ({
      organizationId: organization.id,
      name: "Acme Corp",
      stripeCustomerId: customerId,
      billingAddress: {
        line1: "1 Main St",
        line2: null,
        city: "Springfield",
        postalCode: "12345",
        state: null,
        country: "NL",
      },
    });

    it("persists the currency when nothing blocks the switch", async () => {
      const result = await adminUpdateOrganizationAction({
        ...input(),
        currency: Currency.usd,
      });

      expect(result?.serverError).toBeUndefined();
      expect((await storedOrganization()).currency).toBe(Currency.usd);
    });

    it("refuses the switch and names the blocker", async () => {
      await seedOpenEurQuote();

      const result = await adminUpdateOrganizationAction({
        ...input(),
        name: "Renamed",
        currency: Currency.usd,
      });

      expect(result).toEqual({
        serverError:
          "A quote in EUR is still open. Cancel it before switching to USD.",
      });
      expect(await storedOrganization()).toMatchObject({
        name: "Acme Corp",
        currency: Currency.eur,
      });
    });

    it("saves other changes while an open quote exists when the currency is unchanged", async () => {
      await seedOpenEurQuote();

      const result = await adminUpdateOrganizationAction({
        ...input(),
        name: "Renamed",
        currency: Currency.eur,
      });

      expect(result?.serverError).toBeUndefined();
      expect(await storedOrganization()).toMatchObject({
        name: "Renamed",
        currency: Currency.eur,
      });
    });

    it("rejects an unknown currency", async () => {
      const result = await adminUpdateOrganizationAction({
        ...input(),
        currency: "gbp" as Currency,
      });

      expect(result?.validationErrors).toBeDefined();
      expect((await storedOrganization()).currency).toBe(Currency.eur);
    });
  });

  describe("adminSetOrganizationCurrencyAction", () => {
    it("persists the currency when nothing blocks the switch", async () => {
      const result = await adminSetOrganizationCurrencyAction({
        organizationId: organization.id,
        currency: Currency.usd,
      });

      expect(result).toEqual({ data: { currency: Currency.usd } });
      expect((await storedOrganization()).currency).toBe(Currency.usd);
    });

    it("refuses the switch and names the blocker", async () => {
      const { prices } = await seedPricedCourse();
      fake.stripe.seedQuote({
        customerId,
        status: "draft",
        lines: [{ priceId: prices.eur, quantity: 1 }],
      });

      const result = await adminSetOrganizationCurrencyAction({
        organizationId: organization.id,
        currency: Currency.usd,
      });

      expect(result).toEqual({
        serverError:
          "A quote in EUR is still open. Cancel it before switching to USD.",
      });
      expect((await storedOrganization()).currency).toBe(Currency.eur);
    });

    it("skips the guard without a Stripe customer", async () => {
      await seedOpenEurQuote();
      await db.organization.update({
        where: { id: organization.id },
        data: { stripeCustomerId: null },
      });

      await adminSetOrganizationCurrencyAction({
        organizationId: organization.id,
        currency: Currency.usd,
      });

      expect((await storedOrganization()).currency).toBe(Currency.usd);
    });

    it("reports a missing organization", async () => {
      const result = await adminSetOrganizationCurrencyAction({
        organizationId: "000000000000000000000000",
        currency: Currency.usd,
      });

      expect(result).toEqual({ serverError: "Organization not found" });
    });
  });

  describe("adminCurrencySwitchBlockerAction", () => {
    beforeEach(async () => {
      await db.organization.update({
        where: { id: organization.id },
        data: { currency: Currency.usd },
      });
    });

    it("returns no lock when nothing is in flight", async () => {
      const result = await adminCurrencySwitchBlockerAction({
        organizationId: organization.id,
      });

      expect(result).toEqual({
        data: { currency: Currency.usd, lock: null },
      });
    });

    it.each([
      [
        "quote",
        (priceId: string) =>
          fake.stripe.seedQuote({
            customerId,
            status: "open",
            lines: [{ priceId, quantity: 1 }],
          }),
        (id: string) => `/quotes/${id}`,
      ],
      [
        "invoiceItem",
        (priceId: string) => fake.stripe.seedInvoiceItem(customerId, priceId),
        () => `/customers/${customerId}`,
      ],
      [
        "invoice",
        (priceId: string) =>
          fake.stripe.seedInvoice(customerId, [{ priceId, quantity: 1 }], {
            status: "open",
          }),
        (id: string) => `/invoices/${id}`,
      ],
    ])("links a %s lock to the Stripe dashboard", async (kind, seed, path) => {
      const { prices } = await seedPricedCourse();
      const id = seed(prices.usd);

      const result = await adminCurrencySwitchBlockerAction({
        organizationId: organization.id,
      });

      expect(result.data?.currency).toBe(Currency.usd);
      expect(result.data?.lock?.kind).toBe(kind);
      expect(result.data?.lock?.url).toMatch(
        new RegExp(`^https://dashboard\\.stripe\\.com/.*${path(id)}$`),
      );
    });

    it("returns no lock without a Stripe customer", async () => {
      const { prices } = await seedPricedCourse();
      fake.stripe.seedInvoiceItem(customerId, prices.usd);
      await db.organization.update({
        where: { id: organization.id },
        data: { stripeCustomerId: null },
      });

      const result = await adminCurrencySwitchBlockerAction({
        organizationId: organization.id,
      });

      expect(result).toEqual({
        data: { currency: Currency.usd, lock: null },
      });
    });
  });
});

describe("customer admins", () => {
  const snapshot = async () => ({
    organizations: await db.organization.findMany({ orderBy: { id: "asc" } }),
    users: await db.user.findMany({ orderBy: { id: "asc" } }),
    invitations: await db.invitation.findMany({ orderBy: { id: "asc" } }),
    tokens: await db.passwordResetToken.count(),
  });

  it.each([
    [
      "createOrganizationAction",
      () =>
        createOrganizationAction({
          name: "Beta Corp",
          contactPerson: { name: "Jane Doe", email: "jane@beta.com" },
          billingEmail: "billing@beta.com",
        }),
    ],
    [
      "adminUpdateOrganizationAction",
      () =>
        adminUpdateOrganizationAction({
          organizationId: organization.id,
          name: "Hijacked",
          stripeCustomerId: customerId,
          discountPercentage: 100,
          billingAddress: {
            line1: "1 Main St",
            line2: null,
            city: "Springfield",
            postalCode: "12345",
            state: null,
            country: "NL",
          },
        }),
    ],
    [
      "adminSetOrganizationCurrencyAction",
      () =>
        adminSetOrganizationCurrencyAction({
          organizationId: organization.id,
          currency: Currency.usd,
        }),
    ],
    [
      "adminCurrencySwitchBlockerAction",
      () =>
        adminCurrencySwitchBlockerAction({ organizationId: organization.id }),
    ],
    [
      "updateOrganizationStatusAction",
      () =>
        updateOrganizationStatusAction({
          organizationId: organization.id,
          action: "activate",
        }),
    ],
    [
      "deleteOrganizationAction",
      () => deleteOrganizationAction({ organizationId: organization.id }),
    ],
    [
      "createUserAction",
      () =>
        createUserAction({
          organizationId: organization.id,
          email: "new@acme.com",
          name: "New User",
          role: "ADMIN",
        }),
    ],
    [
      "adminReinviteUserAction",
      () =>
        adminReinviteUserAction({
          organizationId: organization.id,
          email: "joe@acme.com",
        }),
    ],
    [
      "deleteUserAction",
      () =>
        deleteUserAction({
          organizationId: organization.id,
          email: "joe@acme.com",
        }),
    ],
    [
      "adminSendPasswordResetLinkAction",
      async () =>
        adminSendPasswordResetLinkAction({
          organizationId: organization.id,
          userId: (
            await db.user.findFirstOrThrow({
              where: { organizationId: organization.id },
            })
          ).id,
        }),
    ],
    [
      "adminUpdateUserAction",
      async () =>
        adminUpdateUserAction({
          organizationId: organization.id,
          kind: "invitation",
          id: (await db.invitation.findFirstOrThrow()).id,
          name: "Renamed",
          email: "joe@acme.com",
        }),
    ],
    [
      "activateOrganizationsAndInviteAdminsAction",
      async () =>
        activateOrganizationsAndInviteAdminsAction({
          users: [
            {
              organizationId: organization.id,
              adminEmail: (
                await db.user.findFirstOrThrow({
                  where: { organizationId: organization.id },
                })
              ).email,
            },
          ],
        }),
    ],
  ])("%s is refused and changes nothing", async (_name, run) => {
    ({ organization } = await signInAsMember({
      stripeCustomerId: customerId,
      status: "PENDING",
    }));
    await seedInvitation();
    const before = await snapshot();
    const stripeRequests = fake.requests().length;

    const result = await run();

    expect(result?.serverError).toBe("Unauthorized");
    expect(await snapshot()).toEqual(before);
    expect(fake.requests()).toHaveLength(stripeRequests);
    expect(fake.scaleway.emails()).toEqual([]);
  });
});
