import {
  getOrganizationByStripeCustomerId,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const handleCustomerUpdated = async (
  event: Stripe.CustomerUpdatedEvent,
): Promise<NextResponse | null> => {
  const customer = event.data.object;

  if (!customer || !customer.id) {
    logger.error("Customer data is missing");
    return new NextResponse("Webhook Error: Invalid customer data", {
      status: 400,
    });
  }

  try {
    const organization = await getOrganizationByStripeCustomerId(customer.id);
    if (!organization) {
      logger.warn(`Organization not found for customer ID: ${customer.id}`);
      return new NextResponse("Webhook: Organization not found", {
        status: 200,
      });
    }

    // Extract relevant fields from Stripe customer to update organization
    const updateData: Prisma.OrganizationUpdateInput = {};

    if (customer.name) {
      updateData.name = customer.name;
    }

    if (customer.email) {
      updateData.billingEmail = customer.email;
    }

    if (customer.address) {
      updateData.billingAddress = {
        line1: customer.address.line1 || "",
        line2: customer.address.line2,
        city: customer.address.city || "",
        state: customer.address.state,
        postalCode: customer.address.postal_code || "",
        country: customer.address.country || "",
      };
    }

    // Update organization with Stripe customer data
    await updateOrganizationById(organization.id, updateData);

    logger.info(
      `Organization ${organization.id} updated from Stripe customer ${customer.id}`,
    );
    return new NextResponse("Webhook processed successfully", { status: 200 });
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

export const handleCustomerTaxIdCreated = async (
  event: Stripe.CustomerTaxIdCreatedEvent,
): Promise<NextResponse | null> => {
  const taxId = event.data.object;

  if (!taxId || !taxId.customer) {
    logger.error("Tax ID data is missing");
    return new NextResponse("Webhook Error: Invalid tax ID data", {
      status: 400,
    });
  }

  try {
    const customerId = taxId.customer as string;
    const organization = await getOrganizationByStripeCustomerId(customerId);
    if (!organization) {
      logger.warn(`Organization not found for customer ID: ${customerId}`);
      return new NextResponse("Webhook: Organization not found", {
        status: 200,
      });
    }

    // Update organization with tax ID
    await updateOrganizationById(organization.id, {
      taxId: taxId.value,
    });

    logger.info(
      `Organization ${organization.id} updated with tax ID from Stripe customer ${customerId}`,
    );
    return new NextResponse("Webhook processed successfully", { status: 200 });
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

export const handleCustomerTaxIdUpdated = async (
  event: Stripe.CustomerTaxIdUpdatedEvent,
): Promise<NextResponse | null> => {
  const taxId = event.data.object;

  if (!taxId || !taxId.customer) {
    logger.error("Tax ID data is missing");
    return new NextResponse("Webhook Error: Invalid tax ID data", {
      status: 400,
    });
  }

  try {
    const customerId = taxId.customer as string;
    const organization = await getOrganizationByStripeCustomerId(customerId);
    if (!organization) {
      logger.warn(`Organization not found for customer ID: ${customerId}`);
      return new NextResponse("Webhook: Organization not found", {
        status: 200,
      });
    }

    // Update organization with tax ID
    await updateOrganizationById(organization.id, {
      taxId: taxId.value,
    });

    logger.info(
      `Organization ${organization.id} updated with tax ID from Stripe customer ${customerId}`,
    );
    return new NextResponse("Webhook processed successfully", { status: 200 });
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

export const handleCustomerTaxIdDeleted = async (
  event: Stripe.CustomerTaxIdDeletedEvent,
): Promise<NextResponse | null> => {
  const taxId = event.data.object;

  if (!taxId || !taxId.customer) {
    logger.error("Tax ID data is missing");
    return new NextResponse("Webhook Error: Invalid tax ID data", {
      status: 400,
    });
  }

  try {
    const customerId = taxId.customer as string;
    const organization = await getOrganizationByStripeCustomerId(customerId);
    if (!organization) {
      logger.warn(`Organization not found for customer ID: ${customerId}`);
      return new NextResponse("Webhook: Organization not found", {
        status: 200,
      });
    }

    // Clear tax ID from organization
    await updateOrganizationById(organization.id, {
      taxId: null,
    });

    logger.info(
      `Organization ${organization.id} tax ID cleared after deletion from Stripe customer ${customerId}`,
    );
    return new NextResponse("Webhook processed successfully", { status: 200 });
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
