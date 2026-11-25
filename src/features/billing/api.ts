import type { Organization, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  fulfillInvoiceSeats,
  stripeAddressToBillingAddress,
} from "@/features/billing/core";
import { INVOICE_FULFILLED_METADATA_KEY } from "@/features/billing/stripe";
import { recordEvent } from "@/features/events/core";
import {
  getOrganizationByStripeCustomerId,
  updateOrganizationById,
} from "@/features/organizations/db";
import { bestEffort } from "@/lib/helpers/best-effort";
import { logger } from "@/lib/helpers/logger";

/**
 * Resolves the organization for a Stripe customer and runs `handler` with it,
 * wrapping the lookup and handler in the uniform webhook error contract: a
 * missing organization is a `200` (Stripe should stop retrying), a thrown
 * `Error` is a `400`, anything else a `500`. Shared by every customer-scoped
 * webhook handler so that contract lives in one place.
 */
const withOrganizationForCustomer = async (
  customerId: string,
  handler: (organization: Organization) => Promise<NextResponse>,
): Promise<NextResponse> => {
  try {
    const organization = await getOrganizationByStripeCustomerId(customerId);
    if (!organization) {
      logger.warning(`Organization not found for customer ID: ${customerId}`);
      return new NextResponse("Webhook: Organization not found", {
        status: 200,
      });
    }
    return await handler(organization);
  } catch (error) {
    if (error instanceof Error) {
      logger.error(`Webhook Error: ${error.message}`);
      return new NextResponse(`Webhook Error: ${error.message}`, {
        status: 400,
      });
    }
    logger.error("Webhook Error: Unknown error");
    return new NextResponse("Webhook Error: Unknown error", { status: 500 });
  }
};

export const handleCustomerUpdated = async (
  event: Stripe.CustomerUpdatedEvent,
): Promise<NextResponse | null> => {
  const customer = event.data.object;

  if (!customer?.id) {
    logger.error("Customer data is missing");
    return new NextResponse("Webhook Error: Invalid customer data", {
      status: 400,
    });
  }

  return withOrganizationForCustomer(customer.id, async (organization) => {
    // Mirror the editable Stripe customer fields back onto the organization.
    // Stripe is the source of truth, and one rule covers every field: a key
    // the payload carries speaks for that field, with `null` meaning cleared
    // in Stripe and clearing the mirror too, while a key the payload omits
    // says nothing and leaves the mirror alone. The payload is typed as a
    // partial snapshot because that is what the key-presence checks assume;
    // the address is replaced wholesale rather than merged, so a line Stripe
    // no longer carries cannot survive locally.
    const snapshot: Partial<Stripe.Customer> = customer;
    const updateData: Prisma.OrganizationUpdateInput = {};

    if ("name" in snapshot) {
      updateData.name = snapshot.name ?? "";
    }

    if ("email" in snapshot) {
      updateData.billingEmail = snapshot.email ?? null;
    }

    if ("address" in snapshot) {
      updateData.billingAddress = stripeAddressToBillingAddress(
        snapshot.address,
      );
    }

    await updateOrganizationById(organization.id, updateData);

    logger.info(
      `Organization ${organization.id} updated from Stripe customer ${customer.id}`,
    );
    return new NextResponse("Webhook processed successfully", { status: 200 });
  });
};

/**
 * Created/updated/deleted tax-id events all write the new value (or `null` on
 * delete) back onto the organization. `clear` distinguishes the delete case.
 */
const handleTaxIdEvent = async (
  event:
    | Stripe.CustomerTaxIdCreatedEvent
    | Stripe.CustomerTaxIdUpdatedEvent
    | Stripe.CustomerTaxIdDeletedEvent,
  { clear = false }: { clear?: boolean } = {},
): Promise<NextResponse | null> => {
  const taxId = event.data.object;

  if (!taxId?.customer) {
    logger.error("Tax ID data is missing");
    return new NextResponse("Webhook Error: Invalid tax ID data", {
      status: 400,
    });
  }

  const customerId = taxId.customer as string;
  const value = clear ? null : taxId.value;

  return withOrganizationForCustomer(customerId, async (organization) => {
    await updateOrganizationById(organization.id, { taxId: value });

    logger.info(
      `Organization ${organization.id} tax ID ${
        value === null ? "cleared" : `set to ${value}`
      } from Stripe customer ${customerId}`,
    );
    return new NextResponse("Webhook processed successfully", { status: 200 });
  });
};

export const handleCustomerTaxIdCreated = (
  event: Stripe.CustomerTaxIdCreatedEvent,
) => handleTaxIdEvent(event);

export const handleCustomerTaxIdUpdated = (
  event: Stripe.CustomerTaxIdUpdatedEvent,
) => handleTaxIdEvent(event);

export const handleCustomerTaxIdDeleted = (
  event: Stripe.CustomerTaxIdDeletedEvent,
) => handleTaxIdEvent(event, { clear: true });

/**
 * Fulfills an invoice's seats when the organization's seat-access policy matches
 * the event that fired (invoice finalized vs. payment received). Invoices the
 * event itself already reports as fulfilled, and policy mismatches, short-circuit
 * with a `200`; everything else goes through `fulfillInvoiceSeats` in
 * `@/features/billing/core`, which is what makes a redelivered event a no-op.
 * This layer only translates its outcome to HTTP: success falls through to the
 * route's `200`, a `DomainError` becomes a `400` so Stripe redelivers. Shared by
 * both invoice webhook handlers, which differ only in the policy they require.
 */
const handleInvoiceFulfillment = async (
  invoice: Stripe.Invoice,
  requiredPolicy: Organization["seatAccessPolicy"],
): Promise<NextResponse | null> => {
  if (!invoice?.customer) {
    logger.error("Invoice data is missing");
    return new NextResponse("Webhook Error: Invalid invoice data", {
      status: 400,
    });
  }

  if (invoice.metadata?.[INVOICE_FULFILLED_METADATA_KEY] === "true") {
    logger.info(`Invoice ${invoice.id} has already been fulfilled`);
    return new NextResponse(
      `Webhook: Invoice ${invoice.id} has already been fulfilled`,
      {
        status: 200,
      },
    );
  }

  try {
    const customerId = invoice.customer as string;
    const organization = await getOrganizationByStripeCustomerId(customerId);
    if (!organization) {
      logger.error("Organization not found for customer ID:", customerId);
      return new NextResponse("Webhook Error: Organization not found", {
        status: 400,
      });
    }

    if (organization.seatAccessPolicy !== requiredPolicy) {
      logger.info(
        `Seat access policy is not set to ${requiredPolicy} for organization ${organization.id}`,
      );
      return new NextResponse(
        `Webhook: Seat access policy not set to ${requiredPolicy}`,
        {
          status: 200,
        },
      );
    }

    await fulfillInvoiceSeats(invoice, organization);
    return null;
  } catch (error) {
    if (error instanceof Error) {
      return new NextResponse(`Webhook Error: ${error.message}`, {
        status: 400,
      });
    }
    return new NextResponse("Webhook Error: Unknown error", { status: 500 });
  }
};

const recordInvoiceFinalized = (invoice: Stripe.Invoice) =>
  bestEffort(`record invoice_finalized for ${invoice?.id}`, async () => {
    const customerId =
      typeof invoice?.customer === "string"
        ? invoice.customer
        : invoice?.customer?.id;
    if (!customerId) return;

    const organization = await getOrganizationByStripeCustomerId(customerId);
    if (!organization) return;

    await recordEvent({
      organizationId: organization.id,
      dedupeKey: `invoice_finalized:${invoice.id}`,
      payload: {
        type: "invoice_finalized",
        organizationName: organization.name,
        invoiceId: invoice.id,
        invoiceNumber: invoice.number,
        invoiceTotal: invoice.total,
        currency: invoice.currency,
      },
    });
  });

export const handleInvoiceFinalized = async (
  event: Stripe.InvoiceFinalizedEvent,
) => {
  await recordInvoiceFinalized(event.data.object);
  return handleInvoiceFulfillment(event.data.object, "INVOICE_FINALIZED");
};

export const handleInvoicePaid = (event: Stripe.InvoicePaidEvent) =>
  handleInvoiceFulfillment(event.data.object, "PAYMENT_RECEIVED");
