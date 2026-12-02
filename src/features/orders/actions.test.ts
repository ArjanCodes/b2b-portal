import type { Organization } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createOrderAction,
  validatePromoCodeAction,
} from "@/features/orders/actions";
import { ORGANIZATION_NOT_ACTIVE_MESSAGE } from "@/lib/auth/policy";
import {
  db,
  fake,
  seedOrganization,
  seedPricedCourse,
  signInAsMember,
} from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let prices: Awaited<ReturnType<typeof seedPricedCourse>>["prices"];
let input: { stripeProductId: string; quantity: number; reference: string };

const invoicesOf = (organization: Organization) =>
  fake.stripe.listInvoices(organization.stripeCustomerId ?? undefined);

beforeEach(async () => {
  const course = await seedPricedCourse();
  prices = course.prices;
  input = { stripeProductId: course.productId, quantity: 3, reference: "" };
});

describe("createOrderAction", () => {
  it("invoices a USD organization with the course's USD price and the ordered quantity", async () => {
    const { organization } = await signInAsMember({ currency: "usd" });

    const result = await createOrderAction(input);

    expect(result.serverError).toBeUndefined();
    expect(invoicesOf(organization)).toMatchObject([
      {
        id: result.data?.invoice.id,
        currency: "usd",
        status: "draft",
        lines: [{ price: prices.usd, quantity: 3 }],
      },
    ]);
  });

  it("refuses a course without a price in the organization currency before any Stripe call", async () => {
    await db.course.updateMany({
      data: {
        prices: [
          { stripePriceId: prices.eur, amount: 129_900, currency: "eur" },
        ],
      },
    });
    await signInAsMember({ currency: "usd" });
    const before = fake.requests().length;

    const result = await createOrderAction({ ...input, promoCode: "SAVE15" });

    expect(result.serverError).toBe("This course is not available in USD");
    expect(fake.requests()).toHaveLength(before);
  });

  it("refuses an unknown course", async () => {
    const { organization } = await signInAsMember();

    const result = await createOrderAction({
      ...input,
      stripeProductId: "prod_unknown",
    });

    expect(result.serverError).toBe("Course not found");
    expect(invoicesOf(organization)).toEqual([]);
  });

  it("refuses an archived course", async () => {
    await db.course.updateMany({ data: { archived: true } });
    const { organization } = await signInAsMember();

    const result = await createOrderAction(input);

    expect(result.serverError).toBe("Course not found");
    expect(invoicesOf(organization)).toEqual([]);
  });

  it.each(["MANUAL", "AUTOMATIC"] as const)(
    "records the order with the organization's %s finalization policy",
    async (invoiceFinalizationPolicy) => {
      const { organization } = await signInAsMember({
        invoiceFinalizationPolicy,
      });

      await createOrderAction(input);

      expect(
        await db.event.findMany({ where: { organizationId: organization.id } }),
      ).toMatchObject([
        { type: "order_placed", payload: { invoiceFinalizationPolicy } },
      ]);
    },
  );

  it("resolves the promo discount server-side and ignores any client-supplied percentage", async () => {
    fake.stripe.seedPromotionCode({ code: "SAVE15", percentOff: 15 });
    const { organization } = await signInAsMember();

    await createOrderAction({
      ...input,
      promoCode: "SAVE15",
      ...({ promoDiscountPct: 99, discountPercentage: 99 } as Record<
        string,
        unknown
      >),
    });

    const [invoice] = invoicesOf(organization);
    expect(fake.stripe.getCoupon(invoice.coupon ?? "")?.percent_off).toBe(15);
  });

  it("refuses a pending organization and creates no invoice", async () => {
    await signInAsMember({ status: "PENDING" });

    const result = await createOrderAction(input);

    expect(result.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(fake.stripe.listInvoices()).toEqual([]);
  });

  it("refuses a signed-out caller and creates no invoice", async () => {
    await seedOrganization({ stripeCustomerId: fake.stripe.seedCustomer() });

    const result = await createOrderAction(input);

    expect(result.serverError).toBe("Unauthorized");
    expect(fake.stripe.listInvoices()).toEqual([]);
  });
});

describe("validatePromoCodeAction", () => {
  it("resolves a code for a pending organization", async () => {
    fake.stripe.seedPromotionCode({ code: "SAVE15", percentOff: 15 });
    await signInAsMember({ status: "PENDING" });

    const result = await validatePromoCodeAction({ promoCode: "SAVE15" });

    expect(result.data).toEqual({ discountPercentage: 15, code: "SAVE15" });
  });

  it("refuses a signed-out caller before asking Stripe", async () => {
    fake.stripe.seedPromotionCode({ code: "SAVE15", percentOff: 15 });

    const result = await validatePromoCodeAction({ promoCode: "SAVE15" });

    expect(result.serverError).toBe("Unauthorized");
    expect(fake.requests()).toEqual([]);
  });
});
