"use server";

import { revalidatePath } from "next/cache";
import { config } from "@/config";
import { finalizeAndSendInvoiceIfNeeded } from "@/features/billing/core";
import { priceInCurrency } from "@/features/courses/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { resetInboxCountMemo } from "@/features/inbox/load";
import { resolvePromoDiscountPct } from "@/features/orders/stripe";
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
      discountPct,
    } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    const course = await getCourseByStripeId(stripeProductId);

    if (!course || course.archived) {
      throw new ActionError("Course is not available for quotes");
    }

    const price = priceInCurrency(course, organization.currency);

    if (!price) {
      throw new ActionError(
        `This course has no price in ${organization.currency.toUpperCase()}`,
      );
    }

    // Resolve the promo code server-side; the client's percentage is never
    // trusted.
    const resolvedPromoPct = promoCode
      ? await resolvePromoDiscountPct(promoCode, stripeCustomerId)
      : 0;
    const promoDiscountPct = Math.max(resolvedPromoPct, discountPct);

    const params = await buildQuoteParams({
      organization,
      priceId: price.stripePriceId,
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

    const course = await getCourseByStripeId(stripeProductId);

    if (!course || course.archived) {
      throw new ActionError("Course is not available for quotes");
    }

    const price = priceInCurrency(course, organization.currency);

    if (!price) {
      throw new ActionError(
        `This course has no price in ${organization.currency.toUpperCase()}`,
      );
    }

    // An unpriced draft for sysadmin review: no discounts, no expiry, and
    // deliberately left unfinalized.
    const quote = await createQuote({
      customer: stripeCustomerId,
      line_items: [{ price: price.stripePriceId, quantity }],
    });

    await notifyQuoteRequested({
      organizationName: organization.name,
      courseName: course.name,
      quantity,
      quoteId: quote.id,
    });

    revalidatePath("/dashboard");

    return { quoteId: quote.id };
  });
