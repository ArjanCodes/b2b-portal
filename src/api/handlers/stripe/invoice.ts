import { fulfillSeats } from "@/api/helpers/stripe/invoice";
import { getOrganizationByStripeCustomerId } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const handleInvoiceFinalized = async (
  event: Stripe.Event,
): Promise<NextResponse | null> => {
  const invoice = event.data.object as Stripe.Invoice;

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
    return await fulfillSeats(invoice, organization, "INVOICE_FINALIZED");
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
  event: Stripe.Event,
): Promise<NextResponse | null> => {
  const invoice = event.data.object as Stripe.Invoice;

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
    return await fulfillSeats(invoice, organization, "PAYMENT_RECEIVED");
  } catch (error) {
    if (error instanceof Error) {
      return new NextResponse(`Webhook Error: ${error.message}`, {
        status: 400,
      });
    }
    return new NextResponse("Webhook Error: Unknown error", { status: 500 });
  }
};
