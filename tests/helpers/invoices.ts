/**
 * Seeding a Stripe invoice the seat fulfillment handler can actually work on.
 *
 * The handler resolves the organization from the invoice's customer and the
 * course from each line's Stripe product, so every id has to line up across the
 * database and the fake Stripe server: the organization's `stripeCustomerId` is
 * a customer the fake knows, and each line's product is a product the fake
 * knows. A line seeded with `course: false` gets the product but no `Course`
 * row, which is how a single line fails to fulfill.
 *
 * ```ts
 * const seeded = await seedFulfillableInvoice(fake, {
 *   seatAccessPolicy: "INVOICE_FINALIZED",
 *   lines: [{ quantity: 3 }],
 * });
 *
 * await deliverStripeWebhook(
 *   request,
 *   stripeInvoiceEvent({
 *     type: "invoice.finalized",
 *     invoiceId: seeded.invoiceId,
 *     customerId: seeded.stripeCustomerId,
 *     lines: seeded.lines,
 *   }),
 * );
 * ```
 */

import type { Organization, SeatAccessPolicy, User } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import { mintStripeCustomerId, mintStripeProductId } from "./billing";
import { seedCourse } from "./courses";
import { seedOrganization } from "./organizations";

export type FulfillableInvoiceLine = {
  quantity: number;
  /**
   * Whether a `Course` row exists for the line's product. Defaults to `true`;
   * `false` seeds the product alone, so the line cannot be fulfilled.
   */
  course?: boolean;
};

/** One seeded invoice line: a quantity, its Stripe ids, and its course, if any. */
export type SeededInvoiceLine = {
  courseId: string | null;
  priceId: string;
  productId: string;
  quantity: number;
};

/** A seeded line that does map to a course. */
export type CourseInvoiceLine = SeededInvoiceLine & { courseId: string };

export type SeedFulfillableInvoiceOptions = {
  /** Defaults to `INVOICE_FINALIZED`, as the schema does. */
  seatAccessPolicy?: SeatAccessPolicy;
  lines: FulfillableInvoiceLine[];
};

export type SeededFulfillableInvoice = {
  organization: Organization;
  /** The organization's admin, who receives the seats-available notification. */
  admin: User;
  stripeCustomerId: string;
  invoiceId: string;
  /** Pass straight to `stripeInvoiceEvent({ lines })`. */
  lines: SeededInvoiceLine[];
};

/** Narrows a seeded line to one that has a course behind it. */
export function isCourseLine(
  line: SeededInvoiceLine,
): line is CourseInvoiceLine {
  return line.courseId !== null;
}

/**
 * The course a seeded line sells. Throws for a line seeded with
 * `course: false`, which a spec only asks about by mistake.
 */
export function courseIdOf(line: SeededInvoiceLine): string {
  if (!isCourseLine(line)) {
    throw new Error(
      `Invoice line for product ${line.productId} was seeded without a course`,
    );
  }

  return line.courseId;
}

export async function seedFulfillableInvoice(
  fake: FakeServices,
  options: SeedFulfillableInvoiceOptions,
): Promise<SeededFulfillableInvoice> {
  const stripeCustomerId = mintStripeCustomerId();
  const seeded = await seedOrganization({
    seatAccessPolicy: options.seatAccessPolicy ?? "INVOICE_FINALIZED",
    stripeCustomerId,
  });
  fake.stripe.seedCustomer({ id: stripeCustomerId });

  const lines: SeededInvoiceLine[] = [];
  for (const line of options.lines) {
    const productId = mintStripeProductId();
    const courseId =
      line.course === false
        ? null
        : (await seedCourse({ stripeProductId: productId })).course.id;
    const { priceId } = fake.stripe.seedProduct({ id: productId });
    lines.push({ courseId, priceId, productId, quantity: line.quantity });
  }

  const invoiceId = fake.stripe.seedInvoice(
    stripeCustomerId,
    lines.map((line) => ({ priceId: line.priceId, quantity: line.quantity })),
  );

  return {
    organization: seeded.organization,
    admin: seeded.admin,
    stripeCustomerId,
    invoiceId,
    lines,
  };
}
