"use server";

import { revalidatePath } from "next/cache";
import { config } from "@/config";
import { finalizeAndSendInvoiceIfNeeded } from "@/features/billing/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { resetInboxCountMemo } from "@/features/inbox/load";
import {
  defaultPriceOf,
  getProductWithDefaultPrice,
  resolvePromoDiscountPct,
} from "@/features/orders/stripe";
import { getOrganizationById } from "@/features/organizations/db";
import { buildQuoteParams, generatedInvoiceOf } from "@/features/quotes/core";
import {
  createQuoteSchema,
  quoteIdSchema,
  requestQuoteSchema,
} from "@/features/quotes/schema";
import {
  acceptQuote,
  cancelQuote,
  createQuote,
  finalizeQuote,
} from "@/features/quotes/stripe";
import { logger } from "@/lib/helpers/logger";
import { notifyQuoteRequested } from "@/lib/integrations/teams";
import {
  ActionError,
  activeOrganizationActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

export const createQuoteAction = sysAdminActionClient
  .inputSchema(createQuoteSchema)
  .action(async ({ parsedInput }) => {
    const {
      organizationId,
      stripeProductId,
      quantity,
      reference,
      promoCode,
      expiresInDays,
    } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    // Resolve the promo code server-side; the client's percentage is never
    // trusted.
    const [course, promoDiscountPct, stripeProduct] = await Promise.all([
      getCourseByStripeId(stripeProductId),
      promoCode ? resolvePromoDiscountPct(promoCode, stripeCustomerId) : 0,
      getProductWithDefaultPrice(stripeProductId),
    ]);

    if (!course || course.archived) {
      throw new ActionError("Course is not available for quotes");
    }

    const params = await buildQuoteParams({
      organization,
      defaultPriceId: defaultPriceOf(stripeProduct).id,
      quantity,
      reference,
      promoDiscountPct,
      expiresInDays,
    });

    const quote = await createQuote(params);

    try {
      await finalizeQuote(quote.id);
    } catch (error) {
      // A leftover draft locks the Stripe customer's currency.
      try {
        await cancelQuote(quote.id);
      } catch (cancelError) {
        logger.error(
          `Failed to cancel draft quote ${quote.id} after finalize failed: ${cancelError instanceof Error ? cancelError.message : String(cancelError)}`,
        );
      }
      throw error;
    }

    revalidatePath(`/admin/organizations/${organizationId}`);

    return { quoteId: quote.id };
  });

export const acceptQuoteAction = sysAdminActionClient
  .inputSchema(quoteIdSchema)
  .action(async ({ parsedInput: { organizationId, quoteId } }) => {
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const quote = await acceptQuote(quoteId);
    const invoice = generatedInvoiceOf(quote);

    await finalizeAndSendInvoiceIfNeeded(invoice, organization);

    resetInboxCountMemo();
    revalidatePath(`/admin/organizations/${organizationId}`);
    revalidatePath("/admin", "layout");
  });

export const cancelQuoteAction = sysAdminActionClient
  .inputSchema(quoteIdSchema)
  .action(async ({ parsedInput: { organizationId, quoteId } }) => {
    await cancelQuote(quoteId);

    resetInboxCountMemo();
    revalidatePath(`/admin/organizations/${organizationId}`);
    revalidatePath("/admin", "layout");
  });

export const requestQuoteAction = activeOrganizationActionClient
  .inputSchema(requestQuoteSchema)
  .action(async ({ parsedInput: { stripeProductId, quantity }, ctx }) => {
    if (!config.featureFlags.quoteRequestEnabled) {
      throw new ActionError("Quote requests are not available.");
    }

    const { organization } = ctx;
    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    const stripeProduct = await getProductWithDefaultPrice(stripeProductId);

    // An unpriced draft for sysadmin review: no discounts, no expiry, and
    // deliberately left unfinalized.
    const quote = await createQuote({
      customer: stripeCustomerId,
      line_items: [{ price: defaultPriceOf(stripeProduct).id, quantity }],
    });

    await notifyQuoteRequested({
      organizationName: organization.name,
      courseName: stripeProduct.name,
      quantity,
      quoteId: quote.id,
    });

    revalidatePath("/dashboard");

    return { quoteId: quote.id };
  });
