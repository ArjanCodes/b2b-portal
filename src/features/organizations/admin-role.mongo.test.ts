import { randomUUID } from "node:crypto";
import { Currency, type PrismaClient } from "@prisma/client";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ORGANIZATION_ADMIN_REQUIRED_MESSAGE } from "@/lib/auth/policy";
import { FakeServices } from "../../../tests/fakes/fake-services";

class RedirectSignal extends Error {
  readonly digest: string;
  constructor(readonly destination: string) {
    super(`NEXT_REDIRECT:${destination}`);
    this.digest = `NEXT_REDIRECT;replace;${destination};307;`;
  }
}

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      if (value === "") {
        cookieJar.delete(name);
      } else {
        cookieJar.set(name, value);
      }
    },
  })),
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((destination: string) => {
    throw new RedirectSignal(destination);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

let replSet: MongoMemoryReplSet;
let fake: FakeServices;
let db: PrismaClient;
let billingActions: typeof import("@/features/billing/actions");
let memberActions: typeof import("@/features/organizations/actions/members");
let apiKeyActions: typeof import("@/features/organizations/actions/api-keys");
let sessionLib: typeof import("@/lib/auth/session");
let passwordLib: typeof import("@/lib/auth/password");
let rsc: typeof import("@/lib/auth/rsc");

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, dbName: "admin_role_test" },
  });
  fake = await new FakeServices().start();

  process.env.DATABASE_URL = replSet.getUri("admin_role_test");
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;
  process.env.SCALEWAY_API_BASE_URL = fake.scalewayUrl;
  process.env.SCALEWAY_ACCESS_KEY = "SCWXXXXXXXXXXXXXXXXX";
  process.env.SCALEWAY_SECRET_KEY = "00000000-0000-4000-8000-000000000000";
  process.env.SCALEWAY_PROJECT_ID = "00000000-0000-4000-8000-000000000001";
  process.env.SCALEWAY_ORGANIZATION_ID = "00000000-0000-4000-8000-000000000002";

  db = (await import("@/lib/db")).default;
  billingActions = await import("@/features/billing/actions");
  memberActions = await import("@/features/organizations/actions/members");
  apiKeyActions = await import("@/features/organizations/actions/api-keys");
  sessionLib = await import("@/lib/auth/session");
  passwordLib = await import("@/lib/auth/password");
  rsc = await import("@/lib/auth/rsc");
}, 120_000);

afterAll(async () => {
  try {
    await db?.$disconnect();
  } finally {
    await Promise.all([replSet?.stop(), fake?.stop()]);
  }
});

beforeEach(() => {
  cookieJar.clear();
  fake.reset();
  vi.clearAllMocks();
});

async function seedOrgWithRoles() {
  const stripeCustomerId = `cus_${randomUUID().replaceAll("-", "").slice(0, 14)}`;
  const initialBillingAddress = {
    line1: "123 Main St",
    line2: null,
    city: "Amsterdam",
    state: null,
    postalCode: "1011AB",
    country: "NL",
  };

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: "Acme Learning",
    email: "billing@acme.test",
    address: {
      line1: initialBillingAddress.line1,
      city: initialBillingAddress.city,
      postal_code: initialBillingAddress.postalCode,
      country: initialBillingAddress.country,
    },
  });

  const organization = await db.organization.create({
    data: {
      name: "Acme Learning",
      appId: `app_${randomUUID()}`,
      status: "ACTIVE",
      currency: Currency.eur,
      stripeCustomerId,
      billingEmail: "billing@acme.test",
      billingAddress: initialBillingAddress,
    },
  });

  const passwordHash = await passwordLib.hashPassword("Strong-Password-123!");

  const admin = await db.user.create({
    data: {
      email: `admin-${randomUUID()}@acme.test`,
      name: "Olivia Owner",
      role: "ADMIN",
      emailVerified: true,
      passwordHash,
      organizationId: organization.id,
    },
  });

  const member = await db.user.create({
    data: {
      email: `member-${randomUUID()}@acme.test`,
      name: "Mark Member",
      role: "USER",
      emailVerified: true,
      passwordHash,
      organizationId: organization.id,
    },
  });

  return { organization, admin, member, stripeCustomerId };
}

async function seedPendingInvitation(organizationId: string, email: string) {
  return await db.invitation.create({
    data: {
      name: "Pending Colleague",
      email,
      role: "USER",
      organizationId,
      code: randomUUID(),
      status: "PENDING",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
}

describe("organization admin role enforcement", () => {
  it("refuses setOrganizationCurrencyAction for a user-role member and allows an admin", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();

    await sessionLib.startSession(member.id);
    const blocked = await memberActions.setOrganizationCurrencyAction({
      currency: Currency.usd,
    });
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(fake.requests()).toHaveLength(0);
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).currency,
    ).toBe(Currency.eur);

    await sessionLib.startSession(admin.id);
    const allowed = await memberActions.setOrganizationCurrencyAction({
      currency: Currency.usd,
    });
    expect(allowed?.serverError).toBeUndefined();
    expect(allowed?.data).toEqual({ currency: Currency.usd });
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).currency,
    ).toBe(Currency.usd);
  });

  it("refuses an admin demoted to user on the next action with the same session", async () => {
    const { organization, admin } = await seedOrgWithRoles();

    await sessionLib.startSession(admin.id);
    const allowed = await memberActions.setOrganizationCurrencyAction({
      currency: Currency.usd,
    });
    expect(allowed?.serverError).toBeUndefined();

    await db.user.update({ where: { id: admin.id }, data: { role: "USER" } });

    const blocked = await memberActions.setOrganizationCurrencyAction({
      currency: Currency.eur,
    });
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).currency,
    ).toBe(Currency.usd);
  });

  it("refuses updateBillingInformationAction for a user-role member and allows an admin", async () => {
    const { organization, admin, member, stripeCustomerId } =
      await seedOrgWithRoles();

    const billingPayload = {
      stripeCustomerId,
      name: "Acme Renamed",
      billingEmail: "finance@acme.test",
      taxId: "NL123456789B01",
      address: {
        line1: "456 Canal Rd",
        line2: "Floor 2",
        city: "Utrecht",
        state: "UT",
        postal_code: "3511AA",
        country: "NL",
      },
    };

    await sessionLib.startSession(member.id);
    const blocked =
      await billingActions.updateBillingInformationAction(billingPayload);
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(fake.requests()).toHaveLength(0);

    const unchanged = await db.organization.findUniqueOrThrow({
      where: { id: organization.id },
    });
    expect(unchanged.name).toBe("Acme Learning");
    expect(unchanged.billingEmail).toBe("billing@acme.test");
    expect(unchanged.taxId).toBeNull();
    expect(unchanged.billingAddress.line1).toBe("123 Main St");

    await sessionLib.startSession(admin.id);
    const allowed =
      await billingActions.updateBillingInformationAction(billingPayload);
    expect(allowed?.serverError).toBeUndefined();

    const updated = await db.organization.findUniqueOrThrow({
      where: { id: organization.id },
    });
    expect(updated.name).toBe("Acme Renamed");
    expect(updated.billingEmail).toBe("finance@acme.test");
    expect(updated.taxId).toBe("NL123456789B01");
    expect(updated.billingAddress.line1).toBe("456 Canal Rd");
  });

  it("refuses updateOrganizationAction for a user-role member and allows an admin", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();

    await sessionLib.startSession(member.id);
    const blocked = await memberActions.updateOrganizationAction({
      organizationName: "Hijacked Org",
    });
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).name,
    ).toBe("Acme Learning");

    await sessionLib.startSession(admin.id);
    const allowed = await memberActions.updateOrganizationAction({
      organizationName: "Acme Academy",
    });
    expect(allowed?.serverError).toBeUndefined();
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).name,
    ).toBe("Acme Academy");
  });

  it("refuses inviteMemberAction for a user-role member and allows an admin", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();
    const inviteeEmail = `invitee-${randomUUID()}@acme.test`;

    await sessionLib.startSession(member.id);
    const blocked = await memberActions.inviteMemberAction({
      name: "New Teammate",
      email: inviteeEmail,
      role: "ADMIN",
    });
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(
      await db.invitation.count({ where: { organizationId: organization.id } }),
    ).toBe(0);
    expect(fake.scaleway.emailsTo(inviteeEmail)).toHaveLength(0);

    await sessionLib.startSession(admin.id);
    const allowed = await memberActions.inviteMemberAction({
      name: "New Teammate",
      email: inviteeEmail,
      role: "USER",
    });
    expect(allowed?.serverError).toBeUndefined();
    expect(
      await db.invitation.count({
        where: { organizationId: organization.id, email: inviteeEmail },
      }),
    ).toBe(1);
    expect(fake.scaleway.emailsTo(inviteeEmail)).toHaveLength(1);
  });

  it("refuses reinviteOrganizationMemberAction for a user-role member and allows an admin", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();
    const inviteeEmail = `reinvite-${randomUUID()}@acme.test`;
    const invitation = await seedPendingInvitation(
      organization.id,
      inviteeEmail,
    );

    await sessionLib.startSession(member.id);
    const blocked = await memberActions.reinviteOrganizationMemberAction({
      email: inviteeEmail,
    });
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    const untouched = await db.invitation.findUniqueOrThrow({
      where: { id: invitation.id },
    });
    expect(untouched.code).toBe(invitation.code);
    expect(fake.scaleway.emailsTo(inviteeEmail)).toHaveLength(0);

    await sessionLib.startSession(admin.id);
    const allowed = await memberActions.reinviteOrganizationMemberAction({
      email: inviteeEmail,
    });
    expect(allowed?.serverError).toBeUndefined();
    expect(
      await db.invitation.findUnique({ where: { id: invitation.id } }),
    ).toBeNull();
    const replacement = await db.invitation.findFirstOrThrow({
      where: { organizationId: organization.id, email: inviteeEmail },
    });
    expect(replacement.code).not.toBe(invitation.code);
    expect(fake.scaleway.emailsTo(inviteeEmail)).toHaveLength(1);
  });

  it("refuses uninviteOrganizationMemberAction for a user-role member and allows an admin", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();
    const inviteeEmail = `uninvite-${randomUUID()}@acme.test`;
    const invitation = await seedPendingInvitation(
      organization.id,
      inviteeEmail,
    );

    await sessionLib.startSession(member.id);
    const blocked = await memberActions.uninviteOrganizationMemberAction({
      email: inviteeEmail,
    });
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(
      await db.invitation.findUnique({ where: { id: invitation.id } }),
    ).not.toBeNull();

    await sessionLib.startSession(admin.id);
    const allowed = await memberActions.uninviteOrganizationMemberAction({
      email: inviteeEmail,
    });
    expect(allowed?.serverError).toBeUndefined();
    expect(
      await db.invitation.findUnique({ where: { id: invitation.id } }),
    ).toBeNull();
  });

  it("refuses removeOrganizationMemberAction for a user-role member and allows an admin", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();
    const targetSession = await sessionLib.startSession(member.id);

    const blocked = await memberActions.removeOrganizationMemberAction({
      memberUserId: admin.id,
    });
    expect(blocked?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(
      await db.user.findUnique({ where: { id: admin.id } }),
    ).not.toBeNull();

    await sessionLib.startSession(admin.id);
    const allowed = await memberActions.removeOrganizationMemberAction({
      memberUserId: member.id,
    });
    expect(allowed?.serverError).toBeUndefined();
    expect(await db.user.findUnique({ where: { id: member.id } })).toBeNull();
    expect(
      await db.session.findUnique({ where: { id: targetSession.id } }),
    ).toBeNull();
    expect(
      await db.user.count({ where: { organizationId: organization.id } }),
    ).toBe(1);
  });

  it("refuses API key generate, regenerate, and delete for a user-role member and allows an admin", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();

    await sessionLib.startSession(member.id);
    expect((await apiKeyActions.generateApiKeyAction())?.serverError).toBe(
      ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
    );
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).apiKey,
    ).toBeNull();

    await sessionLib.startSession(admin.id);
    const generated = await apiKeyActions.generateApiKeyAction();
    expect(generated?.serverError).toBeUndefined();
    expect(generated?.data?.apiKey).toBeTruthy();
    const firstHash = (
      await db.organization.findUniqueOrThrow({
        where: { id: organization.id },
      })
    ).apiKey;
    expect(firstHash).toBeTruthy();

    await sessionLib.startSession(member.id);
    expect((await apiKeyActions.regenerateApiKeyAction())?.serverError).toBe(
      ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
    );
    expect((await apiKeyActions.deleteApiKeyAction())?.serverError).toBe(
      ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
    );
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).apiKey,
    ).toBe(firstHash);

    await sessionLib.startSession(admin.id);
    const regenerated = await apiKeyActions.regenerateApiKeyAction();
    expect(regenerated?.serverError).toBeUndefined();
    expect(regenerated?.data?.apiKey).toBeTruthy();
    const secondHash = (
      await db.organization.findUniqueOrThrow({
        where: { id: organization.id },
      })
    ).apiKey;
    expect(secondHash).toBeTruthy();
    expect(secondHash).not.toBe(firstHash);

    const deleted = await apiKeyActions.deleteApiKeyAction();
    expect(deleted?.serverError).toBeUndefined();
    expect(
      (
        await db.organization.findUniqueOrThrow({
          where: { id: organization.id },
        })
      ).apiKey,
    ).toBeNull();
  });

  it("redirects user-role members in requireOrganizationAdmin and allows admins", async () => {
    const { organization, admin, member } = await seedOrgWithRoles();

    await sessionLib.startSession(member.id);
    await expect(
      rsc.requireOrganizationAdmin("/dashboard/organization/members"),
    ).rejects.toThrow(new RedirectSignal("/dashboard/organization/members"));

    await sessionLib.startSession(admin.id);
    const context = await rsc.requireOrganizationAdmin(
      "/dashboard/organization/members",
    );
    expect(context.organization.id).toBe(organization.id);
    expect(context.user.id).toBe(admin.id);
  });
});
