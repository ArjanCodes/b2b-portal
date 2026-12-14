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
import { assignOrderLearners } from "@/features/seats/order-learners";
import { parseDurationDays } from "@/features/seats/term";
import { DomainError } from "@/lib/errors";
import { bestEffort } from "@/lib/helpers/best-effort";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";

type StripeAddressInput = {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string | null;
};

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

// An open enum since stripe 23: a status Stripe adds later shows no icon.
export type TaxIdVerificationStatus = Stripe.TaxId.Verification.Status;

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

// A deterministic id per percentage makes this a retrieve-or-create, so it
// never scans Stripe's paginated coupon list.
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
    const raced = await retrieveCoupon(couponId);
    if (raced) {
      return raced;
    }
    throw error;
  }
}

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

export function paymentTermDaysFor(organization: {
  paymentTermDays: number | null;
}): number {
  return organization.paymentTermDays || config.stripe.paymentTermsDays;
}

export function calculateDueDate(paymentTermDays: number | null): number {
  const days = paymentTermDaysFor({ paymentTermDays });
  return Math.floor(Date.now() / 1000) + 60 * 60 * 24 * days;
}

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

export async function createInvoiceWithLineItems(
  invoiceData: DraftInvoiceParams,
  price: Price,
  quantity: number,
): Promise<Stripe.Invoice> {
  const invoice = await createInvoice(invoiceData);

  await addInvoiceLine(invoice.id, price.stripePriceId, quantity);

  return invoice;
}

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

/** Whether a placed order's invoice is sent right away, not left for review. */
export function finalizesAutomatically(
  organization: Pick<Organization, "invoiceFinalizationPolicy">,
) {
  return (
    config.featureFlags.automaticallyFinalizeInvoice &&
    organization.invoiceFinalizationPolicy === "AUTOMATIC"
  );
}

export async function finalizeAndSendInvoiceIfNeeded(
  invoice: Stripe.Invoice,
  organization: Organization,
) {
  if (!finalizesAutomatically(organization)) {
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

// Runs after the line commits, so a throw fails the delivery without duplicate
// seats, and the retry skips the line without a second email.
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

// The invoice metadata in an event is Stripe's snapshot from when it created
// the event, so a redelivery never sees a marker written later. The ledger in
// `@/features/billing/db` is the authority instead.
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

  await assignOrderLearners(key);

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
