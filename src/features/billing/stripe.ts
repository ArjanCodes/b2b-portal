import { Stripe } from "stripe";
import { DomainError } from "@/lib/errors";
import { countryTaxIdMap } from "@/lib/helpers/country";
import { logger } from "@/lib/helpers/logger";
import stripe from "@/lib/integrations/stripe";
import {
  collectPages,
  STRIPE_PAGE_SIZE,
} from "@/lib/integrations/stripe-pagination";

export const retrieveCoupon = async (
  couponId: string,
): Promise<Stripe.Coupon | null> => {
  try {
    return await stripe.coupons.retrieve(couponId);
  } catch (error) {
    if (
      error instanceof Stripe.errors.StripeError &&
      error.code === "resource_missing"
    ) {
      return null;
    }
    throw error;
  }
};

export const createCoupon = async (params: Stripe.CouponCreateParams) => {
  return await stripe.coupons.create(params);
};

export const createCustomer = async (params: Stripe.CustomerCreateParams) => {
  return await stripe.customers.create(params);
};

export const updateCustomer = async (
  customerId: string,
  params: Stripe.CustomerUpdateParams,
) => {
  return await stripe.customers.update(customerId, params);
};

export const deleteCustomer = async (customerId: string): Promise<void> => {
  try {
    await stripe.customers.del(customerId);
  } catch (error) {
    if (
      error instanceof Stripe.errors.StripeError &&
      error.code === "resource_missing"
    ) {
      return;
    }
    throw error;
  }
};

export const getCustomerWithTaxIds = async (customerId: string) => {
  const customer = (await stripe.customers.retrieve(customerId, {
    expand: ["tax_ids"],
  })) as Stripe.Customer;

  return customer;
};

export const listInvoices = async (
  filter: {
    status?: Stripe.InvoiceListParams.Status;
    customerId?: string;
  } = {},
) => {
  return await collectPages((startingAfter) =>
    stripe.invoices.list({
      status: filter.status,
      customer: filter.customerId,
      limit: STRIPE_PAGE_SIZE,
      starting_after: startingAfter,
    }),
  );
};

/** The customer's newest invoices first, at most `limit` of them. */
export const listLatestInvoices = async (customerId: string, limit: number) => {
  return await collectPages(
    (startingAfter) =>
      stripe.invoices.list({
        customer: customerId,
        limit: Math.min(limit, STRIPE_PAGE_SIZE),
        starting_after: startingAfter,
      }),
    limit,
  );
};

export const listCurrencyLocks = async (customerId: string) => {
  const [draftQuotes, openQuotes, invoices, invoiceItems] = await Promise.all([
    stripe.quotes.list({ customer: customerId, status: "draft", limit: 1 }),
    stripe.quotes.list({ customer: customerId, status: "open", limit: 1 }),
    stripe.invoices.list({ customer: customerId, status: "open", limit: 1 }),
    stripe.invoiceItems.list({ customer: customerId, pending: true, limit: 1 }),
  ]);

  return {
    quotes: [...draftQuotes.data, ...openQuotes.data],
    invoices: invoices.data,
    invoiceItems: invoiceItems.data,
  };
};

export type DraftInvoiceParams = Omit<
  Stripe.InvoiceCreateParams,
  "auto_advance"
> & { auto_advance?: never };

export const createInvoice = async (invoiceData: DraftInvoiceParams) => {
  return await stripe.invoices.create({ ...invoiceData, auto_advance: false });
};

export const addInvoiceLine = async (
  invoiceId: string,
  priceId: string,
  quantity: number,
) => {
  return await stripe.invoices.addLines(invoiceId, {
    lines: [{ pricing: { price: priceId }, quantity }],
  });
};

export const updateDraftInvoice = async (
  invoiceId: string,
  params: Stripe.InvoiceUpdateParams,
) => {
  return await stripe.invoices.update(invoiceId, params);
};

const enableInvoiceAutoAdvance = async (invoiceId: string) => {
  await stripe.invoices.update(invoiceId, { auto_advance: true });
};

export const retrieveInvoice = async (invoiceId: string) => {
  return await stripe.invoices.retrieve(invoiceId);
};

/** The invoice, or null when Stripe has none with this id. */
export const findInvoice = async (
  invoiceId: string,
): Promise<Stripe.Invoice | null> => {
  try {
    return await stripe.invoices.retrieve(invoiceId);
  } catch (error) {
    if (
      error instanceof Stripe.errors.StripeError &&
      error.code === "resource_missing"
    ) {
      return null;
    }
    throw error;
  }
};

export const INVOICE_FULFILLED_METADATA_KEY = "fulfilled";

export const markInvoiceFulfilled = async (invoiceId: string) => {
  await stripe.invoices.update(invoiceId, {
    metadata: {
      [INVOICE_FULFILLED_METADATA_KEY]: "true",
    },
  });
};

export const finalizeAndSendInvoice = async (invoiceId: string) => {
  await stripe.invoices.finalizeInvoice(invoiceId);
  await enableInvoiceAutoAdvance(invoiceId);
  await stripe.invoices.sendInvoice(invoiceId);
};

export const updateTaxIdForCustomer = async (
  customerId: string,
  taxId: string,
  country: string,
): Promise<void> => {
  const taxIdTypes = countryTaxIdMap.get(country);

  if (!taxIdTypes?.length) {
    logger.error(
      `Failed to update tax id ${taxId} for customer ${customerId} with error: country not supported`,
    );
    throw new DomainError(
      "The country provided is not supported for tax ids. Please try again with a different country or leave the tax id field empty.",
    );
  }

  const existingTaxIds = await stripe.customers.listTaxIds(customerId);

  for (const existing of existingTaxIds.data) {
    try {
      await stripe.customers.deleteTaxId(customerId, existing.id);
    } catch (error) {
      logger.error(
        `Error deleting tax id ${existing.id} for customer ${customerId}: ${error}`,
      );
      throw new DomainError("Failed to delete tax id. Please try again later.");
    }
    logger.info(`Removed tax id ${existing.id} for customer ${customerId}`);
  }

  for (const [index, taxIdType] of taxIdTypes.entries()) {
    try {
      await stripe.customers.createTaxId(customerId, {
        type: taxIdType,
        value: taxId,
      });
      return;
    } catch (error) {
      if (index === taxIdTypes.length - 1) {
        logger.error(
          `Failed to update tax id ${taxId} for customer ${customerId} with error: ${error}`,
        );
        throw new DomainError(
          "Failed to update tax id. Please check the tax id and try again.",
        );
      }
      logger.info(
        `Tax id type ${taxIdType} is not correct. Trying next tax id type.`,
      );
    }
  }
};
