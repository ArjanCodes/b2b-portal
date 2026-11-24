import { Stripe } from "stripe";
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

export const deleteCustomer = async (customerId: string) => {
  return await stripe.customers.del(customerId);
};

export const getCustomerWithTaxIds = async (customerId: string) => {
  const customer = (await stripe.customers.retrieve(customerId, {
    expand: ["tax_ids"],
  })) as Stripe.Customer;

  return customer;
};

export const getInvoicesByCustomerId = async (
  customerId: string,
  params: Omit<Stripe.InvoiceListParams, "customer"> = {},
) => {
  const invoices = await stripe.invoices.list({
    ...params,
    customer: customerId,
  });

  return invoices;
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

export const createInvoice = async (
  invoiceData: Stripe.InvoiceCreateParams,
) => {
  return await stripe.invoices.create(invoiceData);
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

export const enableInvoiceAutoAdvance = async (invoiceId: string) => {
  await stripe.invoices.update(invoiceId, { auto_advance: true });
};

export const retrieveInvoice = async (invoiceId: string) => {
  return await stripe.invoices.retrieve(invoiceId);
};

export const markInvoiceFulfilled = async (invoiceId: string) => {
  await stripe.invoices.update(invoiceId, {
    metadata: {
      fulfilled: "true",
    },
  });
};

export const finalizeAndSendInvoice = async (invoiceId: string) => {
  await stripe.invoices.finalizeInvoice(invoiceId);
  await enableInvoiceAutoAdvance(invoiceId);
  await stripe.invoices.sendInvoice(invoiceId);
};

export const removeTaxIdFromCustomer = async (
  customerId: string,
  taxId: string,
) => {
  try {
    await stripe.customers.deleteTaxId(customerId, taxId);
    return {
      success: true,
      message: "Tax id deleted successfully.",
    };
  } catch (error) {
    logger.error(`Error deleting tax id for customer ${customerId}: ${error}`);
    return {
      success: false,
      message: "Failed to delete tax id. Please try again later.",
    };
  }
};

export const updateTaxIdForCustomer = async (
  customerId: string,
  taxId: string,
  country: string,
) => {
  const taxIdTypes = countryTaxIdMap.get(country);

  if (!taxIdTypes?.length) {
    logger.error(
      `Failed to update tax id ${taxId} for customer ${customerId} with error: country not supported`,
    );
    return {
      success: false,
      message:
        "The country provided is not supported for tax ids. Please try again with a different country or leave the tax id field empty.",
    };
  }

  const taxIds = await stripe.customers.listTaxIds(customerId);

  if (taxIds.data.length) {
    logger.info(`Removing existing tax ids for customer ${customerId}`);
    for (const taxId of taxIds.data) {
      const { success, message } = await removeTaxIdFromCustomer(
        customerId,
        taxId.id,
      );
      if (!success) {
        logger.error(
          `Failed to remove tax id ${taxId.id} for customer ${customerId}: ${message}`,
        );
      }

      logger.info(
        `Successfully removed tax id ${taxId.id} for customer ${customerId}`,
      );
    }
  }

  for (const taxIdType of taxIdTypes) {
    try {
      await stripe.customers.createTaxId(customerId, {
        type: taxIdType,
        value: taxId,
      });

      break;
    } catch (error) {
      // If this is the last tax id type, throw the error
      if (taxIdType === taxIdTypes[taxIdTypes.length - 1]) {
        logger.error(
          `Failed to update tax id ${taxId} for customer ${customerId} with error: ${error}`,
        );
        return {
          success: false,
          message:
            "Failed to update tax id. Please check the tax id and try again.",
        };
      } else {
        logger.info(
          `Tax id type ${taxIdType} is not correct. Trying next tax id type.`,
        );
      }
    }
  }

  return {
    success: true,
    message: "Tax id updated successfully.",
  };
};
