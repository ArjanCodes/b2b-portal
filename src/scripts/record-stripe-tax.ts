import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Organization } from "@prisma/client";
import type Stripe from "stripe";

export const TAX_FIXTURES_DIR = path.join(
  process.cwd(),
  "tests/fakes/stripe/fixtures/tax",
);

export type TaxCase = {
  name: string;
  address: Stripe.AddressParam;
  vatId: string | null;
};

export const TAX_CASES: TaxCase[] = [
  {
    name: "nl-customer",
    address: {
      line1: "Keizersgracht 1",
      city: "Amsterdam",
      postal_code: "1015 CJ",
      country: "NL",
    },
    vatId: null,
  },
  {
    name: "eu-customer-with-vat-id",
    address: {
      line1: "Unter den Linden 1",
      city: "Berlin",
      postal_code: "10117",
      country: "DE",
    },
    vatId: "DE123456789",
  },
  {
    name: "eu-customer-without-vat-id",
    address: {
      line1: "Unter den Linden 1",
      city: "Berlin",
      postal_code: "10117",
      country: "DE",
    },
    vatId: null,
  },
  {
    name: "non-eu-customer",
    address: {
      line1: "1 Market Street",
      city: "San Francisco",
      state: "CA",
      postal_code: "94105",
      country: "US",
    },
    vatId: null,
  },
];

export const TAX_PRICE = { currency: "eur", unitAmount: 49999 } as const;
export const TAX_QUANTITY = 5;

export type TaxAccountFixture = {
  headOffice: string | null;
  defaultTaxBehavior: Stripe.Tax.Settings.Defaults.TaxBehavior | null;
  registrations: {
    country: string;
    type: string;
    placeOfSupplyScheme: string | null;
  }[];
};

const taxParts = (taxes: Stripe.Invoice.TotalTax[] | null | undefined) =>
  (taxes ?? []).map((tax) => ({
    amount: tax.amount,
    tax_behavior: tax.tax_behavior,
    taxability_reason: tax.taxability_reason,
    taxable_amount: tax.taxable_amount,
  }));

export function invoiceTaxParts(invoice: Stripe.Invoice) {
  return {
    currency: invoice.currency,
    subtotal: invoice.subtotal,
    total_excluding_tax: invoice.total_excluding_tax,
    total: invoice.total,
    automatic_tax: {
      enabled: invoice.automatic_tax.enabled,
      status: invoice.automatic_tax.status,
    },
    total_taxes: taxParts(invoice.total_taxes),
    line_taxes: invoice.lines.data.map((line) => taxParts(line.taxes)),
  };
}

export type TaxCaseFixture = {
  case: TaxCase;
  invoice: ReturnType<typeof invoiceTaxParts>;
};

function organizationFor(taxCase: TaxCase, customerId: string): Organization {
  return {
    id: `tax_fixture_${taxCase.name}`,
    name: `Tax fixture ${taxCase.name}`,
    stripeCustomerId: customerId,
    appId: `app_tax_fixture_${taxCase.name}`,
    apiKey: null,
    seatAccessPolicy: "INVOICE_FINALIZED",
    invoiceFinalizationPolicy: "MANUAL",
    paymentTermDays: 30,
    currency: TAX_PRICE.currency,
    billingAddress: {
      line1: taxCase.address.line1 ?? "",
      line2: null,
      city: taxCase.address.city ?? "",
      state: taxCase.address.state ?? null,
      postalCode: taxCase.address.postal_code ?? "",
      country: taxCase.address.country ?? "",
    },
    billingEmail: null,
    taxId: taxCase.vatId,
    discountPercentage: null,
    status: "ACTIVE",
    createdAt: null,
    notes: null,
  };
}

/**
 * The calls the portal makes for an order without a discount, through its own
 * invoice functions. Runs against real Stripe and the fake alike, and imports
 * the Stripe client lazily because it reads the environment on import.
 */
export async function draftTaxInvoice(
  priceId: string,
  taxCase: TaxCase,
): Promise<{ customerId: string; invoice: Stripe.Invoice }> {
  const stripe = (await import("@/lib/integrations/stripe")).default;
  const { prepareInvoiceData } = await import("@/features/billing/core");
  const { addInvoiceLine, createInvoice, retrieveInvoice } = await import(
    "@/features/billing/stripe"
  );

  const customer = await stripe.customers.create({
    name: `Tax fixture ${taxCase.name}`,
    address: taxCase.address,
  });
  if (taxCase.vatId) {
    await stripe.customers.createTaxId(customer.id, {
      type: "eu_vat",
      value: taxCase.vatId,
    });
  }
  const draft = await createInvoice(
    prepareInvoiceData(
      organizationFor(taxCase, customer.id),
      "Tax fixture course",
      TAX_QUANTITY,
    ),
  );
  await addInvoiceLine(draft.id, priceId, TAX_QUANTITY);

  return { customerId: customer.id, invoice: await retrieveInvoice(draft.id) };
}

function registrationParts(
  registration: Stripe.Tax.Registration,
): TaxAccountFixture["registrations"][number] {
  const options = Object.values(registration.country_options).find(Boolean);
  const scheme =
    options && "standard" in options && options.standard
      ? options.standard.place_of_supply_scheme
      : null;

  return {
    country: registration.country,
    type: options?.type ?? "unknown",
    placeOfSupplyScheme: scheme ?? null,
  };
}

function writeFixture(name: string, data: unknown): void {
  writeFileSync(
    path.join(TAX_FIXTURES_DIR, `${name}.json`),
    `${JSON.stringify(data, null, 2)}\n`,
  );
}

/**
 * Records what Stripe Tax answers for each case the portal produces, so the
 * fake can be checked against it. Test mode only; deletes what it creates and
 * archives the product, which Stripe does not let you delete once it has a price.
 */
export async function recordStripeTax(): Promise<void> {
  if (
    !process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") ||
    process.env.STRIPE_API_BASE_URL !== undefined
  ) {
    throw new Error(
      "Run this with a Stripe test mode key (sk_test_...) and without STRIPE_API_BASE_URL.",
    );
  }

  const stripe = (await import("@/lib/integrations/stripe")).default;
  mkdirSync(TAX_FIXTURES_DIR, { recursive: true });

  const settings = await stripe.tax.settings.retrieve();
  const registrations = await stripe.tax.registrations.list({
    status: "active",
    limit: 100,
  });
  const account: TaxAccountFixture = {
    headOffice: settings.head_office?.address.country ?? null,
    defaultTaxBehavior: settings.defaults.tax_behavior,
    registrations: registrations.data.map(registrationParts),
  };
  writeFixture("account", account);
  console.log("Tax settings:", JSON.stringify(account));

  const product = await stripe.products.create({
    name: "Tax fixture recorder",
    default_price_data: {
      currency: TAX_PRICE.currency,
      unit_amount: TAX_PRICE.unitAmount,
    },
  });
  const priceId =
    typeof product.default_price === "string"
      ? product.default_price
      : product.default_price?.id;
  const created: { customerId: string; invoiceId: string }[] = [];

  try {
    if (!priceId) {
      throw new Error(`No default price on product ${product.id}`);
    }
    for (const taxCase of TAX_CASES) {
      const { customerId, invoice } = await draftTaxInvoice(priceId, taxCase);
      created.push({ customerId, invoiceId: invoice.id });
      const fixture: TaxCaseFixture = {
        case: taxCase,
        invoice: invoiceTaxParts(invoice),
      };
      writeFixture(taxCase.name, fixture);
      console.log(`${taxCase.name}:`, JSON.stringify(fixture.invoice));
    }
  } finally {
    for (const { customerId, invoiceId } of created) {
      await stripe.invoices.del(invoiceId);
      await stripe.customers.del(customerId);
    }
    if (priceId) {
      await stripe.prices.update(priceId, { active: false });
    }
    await stripe.products.update(product.id, { active: false });
  }
}
