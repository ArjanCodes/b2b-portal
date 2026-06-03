import { config } from "@/config";
import SeatsAvailableMail from "@/emails/seats-available";
import { getCourseByStripeId } from "@/features/courses/db";
import {
  getOrganizationByStripeCustomerId,
  updateOrganizationById,
} from "@/features/organizations/db";
import { createEmptySeatsForCourse } from "@/features/seats/db";
import { searchUsers } from "@/features/auth/db";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";
import stripe from "@/lib/integrations/stripe";
import { Course, Organization, Prisma } from "@prisma/client";
import { render } from "@react-email/components";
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

const sendSeatsAvailableEmail = async (
  organization: Organization,
  course: Course,
) => {
  logger.info(
    `Sending seats available email to admin user for course ${course.id} in organization ${organization.id}`,
  );

  const users = await searchUsers(
    {
      organizationId: organization.id,
    },
    { orderBy: { createdAt: "asc" } },
  );

  const adminUser = users.find((user) => user.role === "ADMIN");

  if (!adminUser) {
    logger.error("Admin user not found for organization:", organization.id);
    return new NextResponse("Webhook Error: Admin user not found", {
      status: 400,
    });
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
};

const fulfillSeats = async (
  invoice: Stripe.Invoice,
  organization: Organization,
): Promise<NextResponse | null> => {
  for (const lineItem of invoice.lines.data) {
    if (!lineItem.price) {
      logger.error("Line item price is missing");
      return new NextResponse("Webhook Error: Invalid line item data", {
        status: 400,
      });
    }

    const product = await stripe.products.retrieve(
      lineItem.price.product as string,
    );

    if (!product || !product.metadata) {
      logger.error("Product data is missing");
      return new NextResponse("Webhook Error: Invalid product data", {
        status: 400,
      });
    }

    const course = await getCourseByStripeId(product.id);

    if (!course) {
      logger.error("Course not found for product ID:", product.id);
      return new NextResponse("Webhook Error: Course not found", {
        status: 400,
      });
    }

    const quantity = lineItem.quantity || 0;
    logger.info(
      `Creating ${quantity} empty seats for course ${course.id} in organization ${organization.id}`,
    );
    await createEmptySeatsForCourse(
      course.id,
      organization.id,
      quantity,
      invoice.id,
    );
    logger.info(
      `Created ${quantity} empty seats for course ${course.id} in organization ${organization.id}`,
    );

    await stripe.invoices.update(invoice.id, {
      metadata: {
        fulfilled: "true",
      },
    });

    await sendSeatsAvailableEmail(organization, course);
  }

  return null;
};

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

  if (invoice.metadata?.fulfilled === "true") {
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

  if (invoice.metadata?.fulfilled === "true") {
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
