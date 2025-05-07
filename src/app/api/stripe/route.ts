import { config } from "@/config";
import db from "@/lib/db";
import { subscribeToTag } from "@/lib/kit";
import stripe from "@/lib/stripe";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const POST = async (request: Request) => {
  const body = await request.text();
  const sig = headers().get("stripe-signature");

  if (!sig) {
    return new NextResponse("Webhook Error: No signature", {
      status: 400,
    });
  }

  let event: Stripe.Event | null = null;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error("Error verifying webhook signature:", err);
    return new NextResponse("Webhook Error: Invalid signature", {
      status: 400,
    });
  }
  // Handle the event
  switch (event.type) {
    case "customer.created":
      // Subscribe to kit when a customer is created
      const customer = event.data.object;
      if (!customer || !customer.email || !customer.name) {
        console.error("Customer data is missing");
        return new NextResponse("Webhook Error: Invalid customer data", {
          status: 400,
        });
      }

      await subscribeToTag(
        config.kitTags.B2B_ADMIN,
        customer.email,
        customer.name,
      );

      console.log(
        `Subscribed ${customer.name} (${customer.email}) to the B2B Admin tag`,
      );

      break;
    case "invoice.finalized":
      // Seat fulfillment and notify the user that the order has been reviewed
      const invoice = event.data.object;

      if (!invoice || !invoice.customer) {
        console.error("Invoice data is missing");
        return new NextResponse("Webhook Error: Invalid invoice data", {
          status: 400,
        });
      }

      const customerId = invoice.customer as string;

      const organization = await db.organization.findFirst({
        where: {
          stripeCustomerId: customerId,
        },
      });

      if (!organization) {
        console.error("Organization not found for customer ID:", customerId);
        return new NextResponse("Webhook Error: Organization not found", {
          status: 400,
        });
      }

      const seatAccessPolicy = organization.seatAccessPolicy;

      if (seatAccessPolicy !== "INVOICE_FINALIZED") {
        console.info("Seat access policy is not set to INVOICE_FINALIZED");
        return new NextResponse(
          "Webhook: Seat access policy not set to INVOICE_FINALIZED",
          {
            status: 200,
          },
        );
      }

      invoice.lines.data.forEach(async (lineItem) => {
        if (!lineItem.price) {
          console.error("Line item price is missing");
          return new NextResponse("Webhook Error: Invalid line item data", {
            status: 400,
          });
        }

        const product = await stripe.products.retrieve(
          lineItem.price.product as string,
        );

        if (!product || !product.metadata) {
          console.error("Product data is missing");
          return new NextResponse("Webhook Error: Invalid product data", {
            status: 400,
          });
        }

        const course = await db.course.findFirst({
          where: {
            stripeProductId: product.id,
          },
        });

        if (!course) {
          console.error("Course not found for product ID:", product.id);
          return new NextResponse("Webhook Error: Course not found", {
            status: 400,
          });
        }

        const quantity = lineItem.quantity || 0;
        await db.seat.createMany({
          data: Array.from({ length: quantity }, () => ({
            courseId: course.id,
            organizationId: organization.id,
            assignedAt: null,
            learnerId: null,
          })),
        });

        console.log(
          `Fulfilled ${quantity} seats for course ${course.id} for organization ${organization.id}`,
        );
      });

      break;
    case "invoice.paid":
      // Seat fulfillment
      const invoice = event.data.object;

      if (!invoice || !invoice.customer) {
        console.error("Invoice data is missing");
        return new NextResponse("Webhook Error: Invalid invoice data", {
          status: 400,
        });
      }

      const customerId = invoice.customer as string;

      const organization = await db.organization.findFirst({
        where: {
          stripeCustomerId: customerId,
        },
      });

      if (!organization) {
        console.error("Organization not found for customer ID:", customerId);
        return new NextResponse("Webhook Error: Organization not found", {
          status: 400,
        });
      }

      const seatAccessPolicy = organization.seatAccessPolicy;

      if (seatAccessPolicy !== "PAYMENT_RECEIVED") {
        console.info("Seat access policy is not set to PAYMENT_RECEIVED");
        return new NextResponse(
          "Webhook: Seat access policy not set to PAYMENT_RECEIVED",
          {
            status: 200,
          },
        );
      }

      invoice.lines.data.forEach(async (lineItem) => {
        if (!lineItem.price) {
          console.error("Line item price is missing");
          return new NextResponse("Webhook Error: Invalid line item data", {
            status: 400,
          });
        }

        const product = await stripe.products.retrieve(
          lineItem.price.product as string,
        );

        if (!product || !product.metadata) {
          console.error("Product data is missing");
          return new NextResponse("Webhook Error: Invalid product data", {
            status: 400,
          });
        }

        const course = await db.course.findFirst({
          where: {
            stripeProductId: product.id,
          },
        });

        if (!course) {
          console.error("Course not found for product ID:", product.id);
          return new NextResponse("Webhook Error: Course not found", {
            status: 400,
          });
        }

        const quantity = lineItem.quantity || 0;
        await db.seat.createMany({
          data: Array.from({ length: quantity }, () => ({
            courseId: course.id,
            organizationId: organization.id,
            assignedAt: null,
            learnerId: null,
          })),
        });

        console.log(
          `Fulfilled ${quantity} seats for course ${course.id} for organization ${organization.id}`,
        );
      });
      break;
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  return new NextResponse(JSON.stringify({ received: true }), {
    status: 200,
  });
};
