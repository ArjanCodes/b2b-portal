import type { Course, Organization, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { render } from "react-email";
import type Stripe from "stripe";
import { config } from "@/config";
import SeatsAvailableMail from "@/emails/seats-available";
import { getUsersByOrganization } from "@/features/auth/db";
import {
  claimInvoiceFulfilledMarker,
  claimInvoiceLine,
  ensureInvoiceFulfillment,
  getInvoiceFulfillment,
  releaseInvoiceFulfilledMarker,
  releaseInvoiceLine,
} from "@/features/billing/db";
import { getCourseByStripeId } from "@/features/courses/db";
import {
  getOrganizationByStripeCustomerId,
  updateOrganizationById,
} from "@/features/organizations/db";
import { createMissingSeatsForCourse } from "@/features/seats/db";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";
import stripe from "@/lib/integrations/stripe";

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
      // `warning`, not `warn`: the logger runs on syslog levels, where `warn`
      // does not exist and calling it would throw inside this try block, turning
      // the deliberate 200 into a 400 that Stripe retries forever.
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

/**
 * `Organization.billingAddress` is a required composite, so "this organization
 * has no billing address" is this empty one — the same shape a freshly
 * provisioned organization carries — rather than a null column.
 */
const EMPTY_BILLING_ADDRESS = {
  line1: "",
  line2: null,
  city: "",
  state: null,
  postalCode: "",
  country: "",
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
    const updateData: Prisma.OrganizationUpdateInput = {};

    if (customer.name) {
      updateData.name = customer.name;
    }

    if (customer.email) {
      updateData.billingEmail = customer.email;
    }

    // Stripe is the source of truth for the address, so the mirror is replaced
    // wholesale rather than merged: a line Stripe no longer carries must not
    // survive locally. `address: null` is Stripe saying the address is gone, and
    // empties the mirror; a payload that omits the key says nothing about the
    // address and leaves it alone.
    if ("address" in customer) {
      updateData.billingAddress = customer.address
        ? {
            line1: customer.address.line1 || "",
            line2: customer.address.line2,
            city: customer.address.city || "",
            state: customer.address.state,
            postalCode: customer.address.postal_code || "",
            country: customer.address.country || "",
          }
        : EMPTY_BILLING_ADDRESS;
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

const sendSeatsAvailableEmail = async (
  organization: Organization,
  course: Course,
) => {
  logger.info(
    `Sending seats available email to admin user for course ${course.id} in organization ${organization.id}`,
  );

  const users = await getUsersByOrganization(organization.id);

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

/**
 * Fulfills every line of an invoice exactly once, and only then marks the whole
 * invoice fulfilled in Stripe.
 *
 * Stripe redelivers webhooks, and the invoice metadata a delivery carries is the
 * snapshot Stripe took when it created the event, so it can never see a marker
 * this app wrote afterwards. The ledger in `@/features/billing/db` is the
 * authority instead: each line is claimed with an atomic conditional update
 * before its seats are created, so a concurrent redelivery loses the claim and
 * does nothing, and a claim is given back if the work behind it throws, so a
 * retry can finish the line. Seat creation itself only creates what the invoice
 * still owes, which keeps a half-finished create from doubling on retry.
 *
 * The `fulfilled` marker is written back to Stripe once, after the last line:
 * an invoice that failed part way through stays unmarked so Stripe keeps
 * retrying it, and the retry resumes at the line that failed.
 */
const fulfillSeats = async (
  invoice: Stripe.Invoice,
  organization: Organization,
): Promise<NextResponse | null> => {
  const key = {
    organizationId: organization.id,
    stripeInvoiceId: invoice.id,
  };

  await ensureInvoiceFulfillment(key);
  const fulfilledLines = new Set(
    (await getInvoiceFulfillment(key))?.fulfilledLines ?? [],
  );

  for (const [index, lineItem] of invoice.lines.data.entries()) {
    const lineKey = lineItem.id || `line_${index}`;

    if (fulfilledLines.has(lineKey)) {
      logger.info(
        `Invoice ${invoice.id} line ${lineKey} has already been fulfilled`,
      );
      continue;
    }

    if (!lineItem.price) {
      logger.error("Line item price is missing");
      return new NextResponse("Webhook Error: Invalid line item data", {
        status: 400,
      });
    }

    const product = await stripe.products.retrieve(
      lineItem.price.product as string,
    );

    if (!product?.metadata) {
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

    if (!(await claimInvoiceLine(key, lineKey))) {
      logger.info(
        `Invoice ${invoice.id} line ${lineKey} is being fulfilled elsewhere`,
      );
      continue;
    }

    const quantity = lineItem.quantity || 0;
    try {
      logger.info(
        `Creating ${quantity} empty seats for course ${course.id} in organization ${organization.id}`,
      );
      const created = await createMissingSeatsForCourse(
        course.id,
        organization.id,
        quantity,
        invoice.id,
      );
      logger.info(
        `Created ${created} empty seats for course ${course.id} in organization ${organization.id}`,
      );

      await sendSeatsAvailableEmail(organization, course);
    } catch (error) {
      await releaseInvoiceLine(key, lineKey);
      throw error;
    }
  }

  if (await claimInvoiceFulfilledMarker(key)) {
    try {
      await stripe.invoices.update(invoice.id, {
        metadata: {
          fulfilled: "true",
        },
      });
    } catch (error) {
      await releaseInvoiceFulfilledMarker(key);
      throw error;
    }
  }

  return null;
};

/**
 * Fulfills an invoice's seats when the organization's seat-access policy matches
 * the event that fired (invoice finalized vs. payment received). Invoices the
 * event itself already reports as fulfilled, and policy mismatches, short-circuit
 * with a `200`; everything else goes through `fulfillSeats`, which is what makes
 * a redelivered event a no-op. Shared by both invoice webhook handlers, which
 * differ only in the policy they require.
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

export const handleInvoiceFinalized = (event: Stripe.InvoiceFinalizedEvent) =>
  handleInvoiceFulfillment(event.data.object, "INVOICE_FINALIZED");

export const handleInvoicePaid = (event: Stripe.InvoicePaidEvent) =>
  handleInvoiceFulfillment(event.data.object, "PAYMENT_RECEIVED");
