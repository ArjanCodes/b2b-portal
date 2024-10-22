"use server";

import {
  DISCOUNT_TO_COUPON,
  getDiscount,
} from "@/app/dashboard/(home)/products/[productId]/order/discount";
import { getOrganizationById } from "@/lib/crud/organizations";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { createOrderActionSchema } from "@/validations/order";
import { revalidatePath } from "next/cache";
import Stripe from "stripe";

export const createOrderAction = authActionClient
  .schema(createOrderActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    const { productId, quantity, reference } = parsedInput;

    // Retrieve the product
    const product = await stripe.products.retrieve(productId, {
      expand: ["default_price"],
    });

    if (!product) {
      throw new ActionError("Product not found");
    }

    // Create the invoice
    const invoiceData: Stripe.InvoiceCreateParams = {
      customer: stripeCustomerId,
      collection_method: "send_invoice",
      due_date: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14, // 14 days
      description: `${quantity} x ${product.name}`,
      auto_advance: false,
    };

    if (quantity >= 5) {
      const discountPercentage = getDiscount(quantity);

      if (!discountPercentage) {
        return;
      }

      const coupon = DISCOUNT_TO_COUPON[discountPercentage];

      if (coupon) {
        invoiceData.discounts = [
          {
            coupon: coupon,
          },
        ];
      }
    }

    if (reference) {
      invoiceData.custom_fields = [
        {
          name: "Reference",
          value: reference,
        },
      ];
    }

    const invoice = await stripe.invoices.create(invoiceData);

    // Add the line item to the invoice
    await stripe.invoices.addLines(invoice.id, {
      lines: [
        {
          price: (product.default_price as Stripe.Price).id,
          quantity,
        },
      ],
    });

    // Finalize the invoice
    await stripe.invoices.finalizeInvoice(invoice.id);

    // Send the invoice
    await stripe.invoices.sendInvoice(invoice.id);

    revalidatePath("/dashboard");

    return { invoice: JSON.parse(JSON.stringify(invoice)) };
  });
