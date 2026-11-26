import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { FakeServices } from "../fake-services";
import type { TaxSettings } from "./tax";

let fake: FakeServices;
let stripe: Stripe;

beforeAll(async () => {
  fake = await new FakeServices().start();
  stripe = new Stripe("sk_test_fake", {
    apiVersion: "2026-06-24.dahlia",
    host: "127.0.0.1",
    port: fake.port,
    protocol: "http",
  });
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.reset();
});

type Buyer = { country?: string; vatId?: string };

async function draftInvoice(
  buyer: Buyer,
  options: {
    quantity?: number;
    coupon?: string;
    automaticTax?: boolean;
    currency?: string;
  } = {},
) {
  const currency = options.currency ?? "eur";
  const customer = fake.stripe.seedCustomer({
    address: buyer.country ? { country: buyer.country } : null,
  });
  if (buyer.vatId) {
    await stripe.customers.createTaxId(customer, {
      type: "eu_vat",
      value: buyer.vatId,
    });
  }
  const { priceId } = fake.stripe.seedProduct({
    currency,
    unitAmount: 10000,
  });
  const invoice = await stripe.invoices.create({
    customer,
    currency,
    automatic_tax: { enabled: options.automaticTax ?? true },
    ...(options.coupon && { discounts: [{ coupon: options.coupon }] }),
  });
  await stripe.invoices.addLines(invoice.id, {
    lines: [{ pricing: { price: priceId }, quantity: options.quantity ?? 1 }],
  });
  return stripe.invoices.retrieve(invoice.id);
}

function taxSummary(invoice: Stripe.Invoice) {
  return {
    status: invoice.automatic_tax.status,
    total: invoice.total,
    totalExcludingTax: invoice.total_excluding_tax,
    taxes: (invoice.total_taxes ?? []).map((tax) => ({
      amount: tax.amount,
      reason: tax.taxability_reason,
      behavior: tax.tax_behavior,
      taxable: tax.taxable_amount,
    })),
  };
}

const NL_ONLY: Partial<TaxSettings> = {
  registrations: [{ country: "NL", type: "standard" }],
};

describe("stripe tax under the default registrations (NL plus Union OSS)", () => {
  it("charges Dutch VAT on top to a Dutch customer", async () => {
    expect(taxSummary(await draftInvoice({ country: "NL" }))).toEqual({
      status: "complete",
      total: 12100,
      totalExcludingTax: 10000,
      taxes: [
        {
          amount: 2100,
          reason: "standard_rated",
          behavior: "exclusive",
          taxable: 10000,
        },
      ],
    });
  });

  it("charges Dutch VAT to a Dutch customer with a VAT id, since reverse charge is cross-border only", async () => {
    const invoice = await draftInvoice({
      country: "NL",
      vatId: "NL123456789B01",
    });
    expect(invoice.total_taxes?.[0]?.taxability_reason).toBe("standard_rated");
    expect(invoice.total).toBe(12100);
  });

  it("charges German VAT to a German address with a Dutch VAT id, since a domestic VAT id is a B2C sale", async () => {
    const invoice = await draftInvoice({
      country: "DE",
      vatId: "NL123456789B01",
    });
    expect(invoice.total_taxes?.[0]?.taxability_reason).toBe("standard_rated");
    expect(invoice.total).toBe(11900);
  });

  it("reverse charges an EU business with a VAT id", async () => {
    expect(
      taxSummary(await draftInvoice({ country: "DE", vatId: "DE123456789" })),
    ).toEqual({
      status: "complete",
      total: 10000,
      totalExcludingTax: 10000,
      taxes: [
        {
          amount: 0,
          reason: "reverse_charge",
          behavior: "exclusive",
          taxable: 10000,
        },
      ],
    });
  });

  it("charges the customer country's VAT to an EU customer without a VAT id", async () => {
    expect(taxSummary(await draftInvoice({ country: "DE" }))).toEqual({
      status: "complete",
      total: 11900,
      totalExcludingTax: 10000,
      taxes: [
        {
          amount: 1900,
          reason: "standard_rated",
          behavior: "exclusive",
          taxable: 10000,
        },
      ],
    });
  });

  it("does not collect from a customer outside the EU", async () => {
    expect(taxSummary(await draftInvoice({ country: "US" }))).toEqual({
      status: "complete",
      total: 10000,
      totalExcludingTax: 10000,
      taxes: [
        {
          amount: 0,
          reason: "not_collecting",
          behavior: "exclusive",
          taxable: 0,
        },
      ],
    });
  });

  it("taxes the amount after the coupon, on the line and in the total", async () => {
    const coupon = fake.stripe.seedCoupon({ percentOff: 10 });
    const invoice = await draftInvoice(
      { country: "NL" },
      { quantity: 3, coupon },
    );

    expect(invoice.total_excluding_tax).toBe(27000);
    expect(invoice.total_taxes?.[0]?.amount).toBe(5670);
    expect(invoice.lines.data[0].taxes?.[0]?.amount).toBe(5670);
    expect(invoice.total).toBe(32670);
  });

  it("needs a customer address before it can compute tax", async () => {
    expect(taxSummary(await draftInvoice({}))).toMatchObject({
      status: "requires_location_inputs",
      total: 10000,
      taxes: [],
    });
  });

  it("computes nothing when automatic tax is off", async () => {
    expect(
      taxSummary(
        await draftInvoice({ country: "NL" }, { automaticTax: false }),
      ),
    ).toMatchObject({ status: null, total: 10000, taxes: [] });
  });
});

describe("stripe tax under other registrations", () => {
  it("does not collect from an EU consumer with only a Dutch registration", async () => {
    fake.stripe.configureTax(NL_ONLY);

    expect(taxSummary(await draftInvoice({ country: "DE" })).taxes).toEqual([
      {
        amount: 0,
        reason: "not_collecting",
        behavior: "exclusive",
        taxable: 0,
      },
    ]);
  });

  it("still reverse charges an EU business with only a Dutch registration", async () => {
    fake.stripe.configureTax(NL_ONLY);

    const invoice = await draftInvoice({
      country: "DE",
      vatId: "DE123456789",
    });
    expect(invoice.total_taxes?.[0]?.taxability_reason).toBe("reverse_charge");
  });

  it("charges Dutch VAT to an EU consumer under the small seller scheme", async () => {
    fake.stripe.configureTax({
      registrations: [{ country: "NL", type: "standard", smallSeller: true }],
    });

    expect(taxSummary(await draftInvoice({ country: "DE" })).total).toBe(12100);
  });

  it("takes inclusive VAT out of the price instead of adding it", async () => {
    fake.stripe.configureTax({ defaultTaxBehavior: "inclusive" });

    expect(taxSummary(await draftInvoice({ country: "NL" }))).toEqual({
      status: "complete",
      total: 10000,
      totalExcludingTax: 8264,
      taxes: [
        {
          amount: 1736,
          reason: "standard_rated",
          behavior: "inclusive",
          taxable: 8264,
        },
      ],
    });
  });

  it("keeps the subtotal excluding tax before the discount when tax is inclusive", async () => {
    fake.stripe.configureTax({ defaultTaxBehavior: "inclusive" });
    const coupon = fake.stripe.seedCoupon({ percentOff: 50 });

    const invoice = await draftInvoice({ country: "NL" }, { coupon });
    expect({
      subtotal: invoice.subtotal,
      subtotalExcludingTax: invoice.subtotal_excluding_tax,
      totalExcludingTax: invoice.total_excluding_tax,
      total: invoice.total,
    }).toEqual({
      subtotal: 10000,
      subtotalExcludingTax: 8264,
      totalExcludingTax: 4132,
      total: 5000,
    });
  });

  it("restores the default registrations on reset", async () => {
    fake.stripe.configureTax(NL_ONLY);
    fake.reset();

    expect(taxSummary(await draftInvoice({ country: "DE" })).total).toBe(11900);
  });
});

describe("stripe tax on quotes", () => {
  it("adds tax to the quote total and carries automatic tax to the accepted quote's invoice", async () => {
    const customer = fake.stripe.seedCustomer({ address: { country: "NL" } });
    const { priceId } = fake.stripe.seedProduct({
      currency: "eur",
      unitAmount: 10000,
    });
    const quote = await stripe.quotes.create({
      customer,
      line_items: [{ price: priceId, quantity: 2 }],
      automatic_tax: { enabled: true },
    });

    expect(quote.amount_total).toBe(24200);
    expect(quote.total_details.amount_tax).toBe(4200);

    await stripe.quotes.finalizeQuote(quote.id);
    const accepted = await stripe.quotes.accept(quote.id);
    const invoice = await stripe.invoices.retrieve(String(accepted.invoice));

    expect(invoice.automatic_tax.enabled).toBe(true);
    expect(invoice.total).toBe(24200);
  });

  it("splits discount and tax over the line items in step with the quote totals", async () => {
    const customer = fake.stripe.seedCustomer({ address: { country: "NL" } });
    const { priceId } = fake.stripe.seedProduct({
      currency: "eur",
      unitAmount: 10000,
    });
    const coupon = fake.stripe.seedCoupon({ percentOff: 10 });
    const { id } = await stripe.quotes.create({
      customer,
      line_items: [{ price: priceId, quantity: 2 }],
      discounts: [{ coupon }],
      automatic_tax: { enabled: true },
    });

    const quote = await stripe.quotes.retrieve(id, { expand: ["line_items"] });
    const [line] = quote.line_items?.data ?? [];
    expect({
      amount_subtotal: line?.amount_subtotal,
      amount_discount: line?.amount_discount,
      amount_tax: line?.amount_tax,
      amount_total: line?.amount_total,
    }).toEqual({
      amount_subtotal: quote.amount_subtotal,
      amount_discount: quote.total_details.amount_discount,
      amount_tax: quote.total_details.amount_tax,
      amount_total: quote.amount_total,
    });
    expect(quote.amount_total).toBe(21780);
  });
});

describe("stripe tax with the default behavior inferred by currency", () => {
  it("is inclusive for EUR", async () => {
    fake.stripe.configureTax({ defaultTaxBehavior: "inferred_by_currency" });

    const invoice = await draftInvoice({ country: "NL" });
    expect(invoice.total_taxes?.[0]?.tax_behavior).toBe("inclusive");
    expect(invoice.total).toBe(10000);
  });

  it("is exclusive for USD", async () => {
    fake.stripe.configureTax({ defaultTaxBehavior: "inferred_by_currency" });

    const invoice = await draftInvoice({ country: "NL" }, { currency: "usd" });
    expect(invoice.total_taxes?.[0]?.tax_behavior).toBe("exclusive");
    expect(invoice.total).toBe(12100);
  });
});
