import { fulfillSeats } from "@/api/helpers/stripe/invoice";
import { getOrganizationByStripeCustomerId } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const handleInvoiceFinalized = async (
  event: Stripe.InvoiceFinalizedEvent,
): Promise<NextResponse | null> => {
  const invoice = event.data.object;

  if (!invoice || !invoice.customer) {
    logger.error("Invoice data is missing");
    return new NextResponse("Webhook Error: Invalid invoice data", {
      status: 400,
    });
  }

  if (invoice.metadata?.fullfilled === "true") {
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

    if (organization.seatAccessPolicy !== "INVOICE_FINALIZED") {
      logger.info(
        `Seat access policy is not set to INVOICE_FINALIZED for organization ${organization.id}`,
      );
      return new NextResponse(
        `Webhook: Seat access policy not set to INVOICE_FINALIZED`,
        {
          status: 200,
        },
      );
    }

    return await fulfillSeats(invoice, organization);
  } catch (error) {
    if (error instanceof Error) {
      return new NextResponse(`Webhook Error: ${error.message}`, {
        status: 400,
      });
    }
    return new NextResponse("Webhook Error: Unknown error", { status: 500 });
  }
};

export const handleInvoicePaid = async (
  event: Stripe.InvoicePaidEvent,
): Promise<NextResponse | null> => {
  const invoice = event.data.object;

  if (invoice.metadata?.fullfilled === "true") {
    logger.info(`Invoice ${invoice.id} has already been fulfilled`);
    return new NextResponse(
      `Webhook: Invoice ${invoice.id} has already been fulfilled`,
      {
        status: 200,
      },
    );
  }

  if (!invoice || !invoice.customer) {
    logger.error("Invoice data is missing");
    return new NextResponse("Webhook Error: Invalid invoice data", {
      status: 400,
    });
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

    if (organization.seatAccessPolicy !== "PAYMENT_RECEIVED") {
      logger.info(
        `Seat access policy is not set to PAYMENT_RECEIVED for organization ${organization.id}`,
      );
      return new NextResponse(
        `Webhook: Seat access policy not set to PAYMENT_RECEIVED`,
        {
          status: 200,
        },
      );
    }

    return await fulfillSeats(invoice, organization);
  } catch (error) {
    if (error instanceof Error) {
      return new NextResponse(`Webhook Error: ${error.message}`, {
        status: 400,
      });
    }
    return new NextResponse("Webhook Error: Unknown error", { status: 500 });
  }
};
