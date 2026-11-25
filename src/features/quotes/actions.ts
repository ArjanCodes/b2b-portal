"use server";

import { revalidatePath } from "next/cache";
import { config } from "@/config";
import { finalizeAndSendInvoiceIfNeeded } from "@/features/billing/core";
import { priceInCurrency } from "@/features/courses/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { recordEvent } from "@/features/events/core";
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
import { bestEffort } from "@/lib/helpers/best-effort";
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
      await bestEffort(
        `cancel draft quote ${quote.id} after finalize failed`,
        () => cancelQuote(quote.id),
      );
      throw error;
    }

    revalidatePath(`/admin/organizations/${organizationId}`);

    return { quoteId: quote.id };
  });

export const acceptQuoteAction = sysAdminActionClient
  .inputSchema(quoteIdSchema)
  .action(async ({ parsedInput: { organizationId, quoteId }, ctx }) => {
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const quote = await acceptQuote(quoteId);
    const invoice = generatedInvoiceOf(quote);

    await recordEvent({
      organizationId,
      actorUserId: ctx.user.id,
      payload: {
        type: "quote_accepted",
        organizationName: organization.name,
        quoteId: quote.id,
        quoteNumber: quote.number,
        amountTotal: quote.amount_total,
        currency: quote.currency ?? organization.currency,
      },
    });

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

    await recordEvent({
      organizationId: organization.id,
      payload: {
        type: "quote_requested",
        organizationName: organization.name,
        courseName: course.name,
        quantity,
        quoteId: quote.id,
      },
    });

    revalidatePath("/dashboard");

    return { quoteId: quote.id };
  });
