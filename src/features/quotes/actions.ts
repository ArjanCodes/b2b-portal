"use server";

import { revalidatePath } from "next/cache";
import { priceInCurrency } from "@/features/courses/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { recordEvent } from "@/features/events/core";
import { resetInboxCountMemo } from "@/features/inbox/load";
import { resolveOrderLine } from "@/features/orders/line";
import { createOrderActionSchema } from "@/features/orders/schema";
import { resolvePromoDiscountPct } from "@/features/orders/stripe";
import { getOrganizationById } from "@/features/organizations/db";
import {
  acceptQuoteIntoInvoice,
  buildQuoteParams,
  createFinalizedQuote,
  decideOpenQuoteOf,
  emailQuoteToAdmins,
  invoiceAcceptedQuote,
  retrieveQuoteOf,
} from "@/features/quotes/core";
import {
  createQuoteSchema,
  customerQuoteIdSchema,
  quoteIdSchema,
} from "@/features/quotes/schema";
import { acceptQuote, cancelQuote } from "@/features/quotes/stripe";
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

    const quote = await createFinalizedQuote(params);

    await bestEffort(`email quote ${quote.id} to the organization admins`, () =>
      emailQuoteToAdmins(organization, quote, {
        courseName: course.name,
        seats: quantity,
      }),
    );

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

    await retrieveQuoteOf(organization, quoteId);
    await acceptQuoteIntoInvoice(quoteId, organization, ctx.user.id);

    resetInboxCountMemo();
    revalidatePath(`/admin/organizations/${organizationId}`);
    revalidatePath("/admin", "layout");
  });

export const cancelQuoteAction = sysAdminActionClient
  .inputSchema(quoteIdSchema)
  .action(async ({ parsedInput: { organizationId, quoteId } }) => {
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    await retrieveQuoteOf(organization, quoteId);
    await cancelQuote(quoteId);

    resetInboxCountMemo();
    revalidatePath(`/admin/organizations/${organizationId}`);
    revalidatePath("/admin", "layout");
  });

export const createCustomerQuoteAction = activeOrganizationActionClient
  .inputSchema(createOrderActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { organization } = ctx;
    const { quantity, reference } = parsedInput;

    const { course, price, promoDiscountPct } = await resolveOrderLine(
      organization,
      await getCourseByStripeId(parsedInput.stripeProductId),
      { promoCode: parsedInput.promoCode, invalidPromo: "ignore" },
    );

    const quote = await createFinalizedQuote(
      await buildQuoteParams({
        organization,
        priceId: price.stripePriceId,
        quantity,
        reference,
        promoDiscountPct,
      }),
    );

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

    resetInboxCountMemo();
    revalidatePath("/dashboard/organization/quotes");

    return { quoteId: quote.id };
  });

export const acceptCustomerQuoteAction = activeOrganizationActionClient
  .inputSchema(customerQuoteIdSchema)
  .action(async ({ parsedInput: { quoteId }, ctx: { organization } }) => {
    const quote = await decideOpenQuoteOf(organization, quoteId, acceptQuote);
    await invoiceAcceptedQuote(quote, organization);

    revalidateAfterCustomerDecision();
  });

export const declineCustomerQuoteAction = activeOrganizationActionClient
  .inputSchema(customerQuoteIdSchema)
  .action(async ({ parsedInput: { quoteId }, ctx: { organization } }) => {
    await decideOpenQuoteOf(organization, quoteId, cancelQuote);

    revalidateAfterCustomerDecision();
  });

function revalidateAfterCustomerDecision() {
  resetInboxCountMemo();
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin", "layout");
}
