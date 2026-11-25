import type {
  Course,
  InvoiceFinalizationPolicy,
  Organization,
  Price,
  Prisma,
} from "@prisma/client";
import { render } from "react-email";
import type Stripe from "stripe";
import { config } from "@/config";
import SeatsAvailableMail from "@/emails/seats-available";
import { getUsersByOrganization } from "@/features/auth/db";
import {
  claimInvoiceFulfilledMarker,
  claimInvoiceLine,
  ensureInvoiceFulfillment,
  fulfillClaimedInvoiceLine,
  releaseInvoiceFulfilledMarker,
  releaseInvoiceLine,
} from "@/features/billing/db";
import { getEffectiveDiscountWithPromo } from "@/features/billing/discount";
import {
  addInvoiceLine,
  createCoupon,
  createInvoice,
  type DraftInvoiceParams,
  finalizeAndSendInvoice,
  markInvoiceFulfilled,
  retrieveCoupon,
  retrieveInvoice,
} from "@/features/billing/stripe";
import { getCourseByStripeId } from "@/features/courses/db";
import { retrieveProduct } from "@/features/courses/stripe";
import { recordEvent } from "@/features/events/core";
import { createMissingSeatsForCourse } from "@/features/seats/db";
import { parseDurationDays } from "@/features/seats/term";
import { DomainError } from "@/lib/errors";
import { bestEffort } from "@/lib/helpers/best-effort";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";

/** The address shape Stripe uses, both in its API objects and in form input. */
type StripeAddressInput = {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string | null;
};

/**
 * Maps a Stripe-shaped address onto the organization's mirrored
 * `billingAddress`. `Organization.billingAddress` is a required composite, so
 * "this organization has no billing address" is the empty address a freshly
 * provisioned organization carries rather than a null column, and a missing
 * address maps to exactly that. Shared by the `customer.updated` webhook and
 * the billing form's write-through, so the two paths can never disagree on how
 * the mirror is written.
 */
export function stripeAddressToBillingAddress(
  address: StripeAddressInput | null | undefined,
): Prisma.BillingAddressCreateInput {
  return {
    line1: address?.line1 ?? "",
    line2: address?.line2 ?? null,
    city: address?.city ?? "",
    state: address?.state ?? null,
    postalCode: address?.postal_code ?? "",
    country: address?.country ?? "",
  };
}

export type TaxIdVerificationStatus =
  | "pending"
  | "unavailable"
  | "unverified"
  | "verified";

export type InvoiceView = {
  id: string;
  number: string;
  status: Stripe.Invoice.Status;
  amountTotal: number;
  amountDue: number;
  currency: string;
  dueDate: number | null;
  createdAt: number;
  lineSummary: string;
  firstLineDescription: string | null;
  reference: string | null;
  customerId: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
};

export const summarizeLines = (
  lines: { quantity: number | null; description: string | null }[],
) => {
  if (lines.length === 0) {
    return "No lines";
  }

  return lines
    .map((line) => `${line.quantity ?? 1} × ${line.description || "seats"}`)
    .join(", ");
};

export function toInvoiceView(invoice: Stripe.Invoice): InvoiceView {
  const { customer } = invoice;
  const lines = invoice.lines?.data ?? [];

  return {
    id: invoice.id,
    number: invoice.number ?? "",
    status: invoice.status ?? "draft",
    amountTotal: invoice.total,
    amountDue: invoice.amount_due,
    currency: invoice.currency,
    dueDate: invoice.due_date,
    createdAt: invoice.created,
    lineSummary: summarizeLines(lines),
    firstLineDescription: lines[0]?.description ?? null,
    reference:
      invoice.custom_fields?.find((field) => field.name === "Reference")
        ?.value ?? null,
    customerId:
      typeof customer === "string" ? customer : (customer?.id ?? null),
    hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
    invoicePdf: invoice.invoice_pdf ?? null,
  };
}

/**
 * Returns a Stripe coupon for the given percentage, creating it on demand.
 *
 * Coupons use a deterministic id (`org-discount-<pct>`) so a given percentage
 * always maps to the same coupon. This makes the lookup an idempotent
 * retrieve-or-create — no scanning of the (paginated) global coupon list, so it
 * can't silently miss a coupon that fell off the first page, and volume-tier
 * discounts get a coupon created on demand instead of relying on one to
 * pre-exist.
 */
async function getOrCreateCouponForPercentage(
  percentage: number,
): Promise<Stripe.Coupon> {
  const couponId = `org-discount-${String(percentage).replace(".", "-")}`;

  const existing = await retrieveCoupon(couponId);
  if (existing) {
    return existing;
  }

  try {
    return await createCoupon({
      id: couponId,
      percent_off: percentage,
      duration: "forever",
      name: `${percentage}% off`,
    });
  } catch (error) {
    // Lost a create race with a concurrent invoice — re-check before failing.
    const raced = await retrieveCoupon(couponId);
    if (raced) {
      return raced;
    }
    throw error;
  }
}

/**
 * Finds the applicable coupon based on organization, volume, and promo
 * discounts, using the same selection rule as the client-side price preview.
 * Returns the coupon with the highest discount percentage, or undefined when no
 * discount applies.
 */
export async function findApplicableCoupon(
  organization: Organization,
  quantity: number,
  promoDiscountPct: number,
): Promise<Stripe.Coupon | undefined> {
  const { discountPercentage } = getEffectiveDiscountWithPromo(
    quantity,
    organization.discountPercentage || 0,
    promoDiscountPct,
  );

  if (discountPercentage === 0) {
    return undefined;
  }

  return await getOrCreateCouponForPercentage(discountPercentage);
}

/**
 * The organization's effective payment terms in days, falling back to the
 * configured default when none are set. The single home for that fallback,
 * shared by invoices and quotes.
 */
export function paymentTermDaysFor(organization: {
  paymentTermDays: number | null;
}): number {
  return organization.paymentTermDays || config.stripe.paymentTermsDays;
}

/**
 * Calculates the invoice due date based on organization payment terms.
 */
export function calculateDueDate(paymentTermDays: number | null): number {
  const days = paymentTermDaysFor({ paymentTermDays });
  return Math.floor(Date.now() / 1000) + 60 * 60 * 24 * days;
}

/**
 * Prepares the base invoice data structure with payment settings and automatic tax.
 */
export function prepareInvoiceData(
  organization: Organization,
  productName: string,
  quantity: number,
  reference?: string,
): DraftInvoiceParams {
  if (!organization.stripeCustomerId) {
    throw new Error(
      `Organization ${organization.id} has no Stripe customer ID`,
    );
  }

  return {
    customer: organization.stripeCustomerId,
    currency: organization.currency,
    collection_method: "send_invoice",
    due_date: calculateDueDate(organization.paymentTermDays),
    automatic_tax: {
      enabled: true,
    },
    ...orderInvoiceSettings(
      organization,
      [{ quantity, productName }],
      reference,
    ),
  };
}

/**
 * The invoice settings a direct order sets, which a quote cannot carry. An
 * accepted quote's generated draft gets them too, so both invoices match.
 */
export function orderInvoiceSettings(
  organization: Pick<Organization, "currency">,
  lines: { quantity: number; productName: string }[],
  reference?: string,
) {
  return {
    description: lines
      .map((line) => `${line.quantity} x ${line.productName}`)
      .join(", "),
    payment_settings: {
      payment_method_types: [
        ...config.stripe.paymentMethodsByCurrency[organization.currency],
      ],
    },
    ...(reference && {
      custom_fields: [{ name: "Reference", value: reference }],
    }),
  } satisfies Stripe.InvoiceUpdateParams & DraftInvoiceParams;
}

/**
 * Applies the applicable coupon discount to the invoice data.
 */
export async function applyCouponToInvoice(
  invoiceData: DraftInvoiceParams,
  organization: Organization,
  quantity: number,
  promoDiscountPct: number,
) {
  const coupon = await findApplicableCoupon(
    organization,
    quantity,
    promoDiscountPct,
  );

  if (coupon) {
    invoiceData.discounts = [{ coupon: coupon.id }];
    logger.info(
      `Applying coupon ${coupon.id} with ${coupon.percent_off}% off to invoice for organization ${organization.id}`,
    );
  }

  return invoiceData;
}

/**
 * Creates an invoice in Stripe with the specified line items.
 */
export async function createInvoiceWithLineItems(
  invoiceData: DraftInvoiceParams,
  price: Price,
  quantity: number,
): Promise<Stripe.Invoice> {
  const invoice = await createInvoice(invoiceData);

  await addInvoiceLine(invoice.id, price.stripePriceId, quantity);

  return invoice;
}

/**
 * Constructs a complete invoice with all necessary data, discounts, and line items.
 *
 * This function orchestrates the invoice creation process by:
 * 1. Preparing base invoice data
 * 2. Applying applicable coupons
 * 3. Creating the invoice in Stripe
 * 4. Adding line items
 */
export async function constructInvoice(params: {
  organization: Organization;
  course: Pick<Course, "name">;
  price: Price;
  quantity: number;
  reference?: string;
  promoDiscountPct: number;
}): Promise<Stripe.Invoice> {
  const { organization, course, price, quantity, reference, promoDiscountPct } =
    params;

  let invoiceData = prepareInvoiceData(
    organization,
    course.name,
    quantity,
    reference,
  );

  invoiceData = await applyCouponToInvoice(
    invoiceData,
    organization,
    quantity,
    promoDiscountPct,
  );

  return await createInvoiceWithLineItems(invoiceData, price, quantity);
}

/**
 * Finalizes and sends an invoice if automatic finalization is enabled.
 */
export async function finalizeAndSendInvoiceIfNeeded(
  invoice: Stripe.Invoice,
  organization: Organization,
) {
  const shouldAutoFinalize =
    config.featureFlags.automaticallyFinalizeInvoice &&
    organization.invoiceFinalizationPolicy === "AUTOMATIC";

  if (!shouldAutoFinalize) {
    return;
  }

  logger.info(`Finalizing and sending invoice ${invoice.id}`);
  await finalizeAndSendInvoice(invoice.id);
  logger.info(`Invoice ${invoice.id} sent`);
}

export async function notifyOrderPlaced(params: {
  organizationId: string;
  organizationName: string;
  invoiceFinalizationPolicy: InvoiceFinalizationPolicy;
  invoiceId: string;
  quantity: number;
  productName: string;
}) {
  const {
    organizationId,
    organizationName,
    invoiceFinalizationPolicy,
    invoiceId,
    quantity,
    productName,
  } = params;

  await bestEffort("record order_placed event", async () => {
    const invoice = await retrieveInvoice(invoiceId);

    await recordEvent({
      organizationId,
      payload: {
        type: "order_placed",
        organizationName,
        invoiceId: invoice.id,
        productName,
        quantity,
        invoiceTotal: invoice.total,
        currency: invoice.currency,
        invoiceFinalizationPolicy,
      },
    });
  });
}

/**
 * Notifies the organization's admin that a course has seats to assign. It runs
 * after the line's seats and fulfilled mark commit, so a throw here (such as a
 * missing admin) fails the delivery without duplicating seats, and a retry
 * skips the fulfilled line without resending this email. `sendMail` itself
 * swallows transport failures by design.
 */
async function sendSeatsAvailableEmail(
  organization: Organization,
  course: Course,
) {
  logger.info(
    `Sending seats available email to admin user for course ${course.id} in organization ${organization.id}`,
  );

  const users = await getUsersByOrganization(organization.id);

  const adminUser = users.find((user) => user.role === "ADMIN");

  if (!adminUser) {
    logger.error("Admin user not found for organization:", organization.id);
    throw new DomainError("Admin user not found");
  }

  const emailHtml = await render(
    SeatsAvailableMail({
      seatAssignmentUrl: `${config.url}/dashboard/courses/${course.id}/seats`,
    }),
  );

  await sendMail({
    to: adminUser.email,
    subject: "Seats available for your course",
    html: emailHtml,
    cc: [config.email.main],
  });

  logger.info(
    `Seats available email sent to admin user ${adminUser.email} for course ${course.id} in organization ${organization.id}`,
  );
}

/**
 * Fulfills every line of an invoice exactly once, and only then marks the whole
 * invoice fulfilled in Stripe.
 *
 * Stripe redelivers webhooks, and the invoice metadata a delivery carries is the
 * snapshot Stripe took when it created the event, so it can never see a marker
 * this app wrote afterwards. The ledger in `@/features/billing/db` is the
 * authority instead: each line is claimed before any work happens on it, and
 * its seats commit together with its fulfilled mark, fenced on that claim. A
 * claim is given back if the work behind it throws, and expires if the
 * delivery holding it dies, so a retry can always finish the line.
 *
 * A delivery that finds a line held by another delivery still works the other
 * lines, then throws, so Stripe retries instead of taking a 2xx for an invoice
 * that may never finish. The `fulfilled` marker is written back to Stripe once,
 * and only when every line is verifiably fulfilled.
 */
export async function fulfillInvoiceSeats(
  invoice: Stripe.Invoice,
  organization: Organization,
) {
  const key = {
    organizationId: organization.id,
    stripeInvoiceId: invoice.id,
  };

  await ensureInvoiceFulfillment(key);

  const heldLines: string[] = [];

  for (const [index, lineItem] of invoice.lines.data.entries()) {
    // The ledger is keyed by the line's Stripe id. An id-less line cannot be
    // tracked, and silently keying it by position would let a reordered
    // redelivery double-fulfill, so it fails the delivery for Stripe to retry.
    if (!lineItem.id) {
      logger.error(`Invoice ${invoice.id} line at index ${index} has no id`);
      throw new DomainError(`Invoice ${invoice.id} line ${index} has no id`);
    }
    const lineKey = lineItem.id;

    const claim = await claimInvoiceLine(key, lineKey);
    if (claim.status === "fulfilled") {
      logger.info(
        `Invoice ${invoice.id} line ${lineKey} has already been fulfilled`,
      );
      continue;
    }
    if (claim.status === "held") {
      logger.info(
        `Invoice ${invoice.id} line ${lineKey} is being fulfilled elsewhere`,
      );
      heldLines.push(lineKey);
      continue;
    }

    try {
      const productId = lineItem.pricing?.price_details?.product;

      if (!productId) {
        logger.error("Line item product is missing");
        throw new DomainError("Invalid line item data");
      }

      const product = await retrieveProduct(productId);

      if (!product?.metadata) {
        logger.error("Product data is missing");
        throw new DomainError("Invalid product data");
      }

      const course = await getCourseByStripeId(product.id);

      if (!course) {
        logger.error("Course not found for product ID:", product.id);
        throw new DomainError("Course not found");
      }

      const quantity = lineItem.quantity || 0;
      const durationDays = parseDurationDays(product.metadata);
      logger.info(
        `Creating ${quantity} empty seats for course ${course.id} in organization ${organization.id}`,
      );
      const created = await fulfillClaimedInvoiceLine(
        key,
        lineKey,
        claim.claimedAt,
        (tx) =>
          createMissingSeatsForCourse(
            course.id,
            organization.id,
            quantity,
            invoice.id,
            durationDays,
            tx,
          ),
      );
      logger.info(
        `Created ${created} empty seats for course ${course.id} in organization ${organization.id}`,
      );

      await sendSeatsAvailableEmail(organization, course);
    } catch (error) {
      await releaseInvoiceLine(key, lineKey, claim.claimedAt);
      throw error;
    }
  }

  if (heldLines.length > 0) {
    throw new DomainError(
      `Invoice ${invoice.id} lines ${heldLines.join(", ")} are being fulfilled by another delivery`,
    );
  }

  const markerClaimedAt = await claimInvoiceFulfilledMarker(key);
  if (!markerClaimedAt) {
    return;
  }

  try {
    await markInvoiceFulfilled(invoice.id);
  } catch (error) {
    await releaseInvoiceFulfilledMarker(key, markerClaimedAt);
    throw error;
  }
}
