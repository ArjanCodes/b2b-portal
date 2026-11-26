import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Currency, Organization } from "@prisma/client";
import type Stripe from "stripe";

export const TAX_FIXTURES_DIR = path.join(
  process.cwd(),
  "tests/fakes/stripe/fixtures/tax",
);

export type TaxCase = {
  name: string;
  address: Stripe.AddressParam;
  vatId: string | null;
  currency: Currency;
  /** Five seats or more get the portal's volume discount coupon. */
  quantity: number;
};

const AMSTERDAM: Stripe.AddressParam = {
  line1: "Keizersgracht 1",
  city: "Amsterdam",
  postal_code: "1015 CJ",
  country: "NL",
};

export const TAX_CASES: TaxCase[] = [
  {
    name: "nl-customer",
    address: AMSTERDAM,
    vatId: null,
    currency: "eur",
    quantity: 1,
  },
  {
    name: "nl-customer-with-vat-id",
    address: AMSTERDAM,
    vatId: "NL123456789B01",
    currency: "eur",
    quantity: 1,
  },
  {
    name: "nl-customer-usd",
    address: AMSTERDAM,
    vatId: null,
    currency: "usd",
    quantity: 1,
  },
  {
    name: "nl-customer-discounted",
    address: AMSTERDAM,
    vatId: null,
    currency: "eur",
    quantity: 5,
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
    currency: "eur",
    quantity: 1,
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
    currency: "eur",
    quantity: 1,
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
    currency: "eur",
    quantity: 1,
  },
];

export const TAX_UNIT_AMOUNT: Record<Currency, number> = {
  eur: 49999,
  usd: 54999,
};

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
    subtotal_excluding_tax: invoice.subtotal_excluding_tax,
    total_discount: (invoice.total_discount_amounts ?? []).reduce(
      (sum, discount) => sum + discount.amount,
      0,
    ),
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
    currency: taxCase.currency,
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

/** What a run has created, filled in as soon as each object exists. */
export type CreatedObjects = { customerIds: string[]; invoiceIds: string[] };

/**
 * The calls the portal makes for an order, through its own customer and
 * invoice functions. Runs against real Stripe and the fake alike, and imports
 * the Stripe client lazily because it reads the environment on import.
 */
export async function draftTaxInvoice(
  priceId: string,
  taxCase: TaxCase,
  created: CreatedObjects,
): Promise<Stripe.Invoice> {
  const { applyCouponToInvoice, prepareInvoiceData } = await import(
    "@/features/billing/core"
  );
  const {
    addInvoiceLine,
    createCustomer,
    createInvoice,
    retrieveInvoice,
    updateTaxIdForCustomer,
  } = await import("@/features/billing/stripe");

  const customer = await createCustomer({
    name: `Tax fixture ${taxCase.name}`,
    address: taxCase.address,
  });
  created.customerIds.push(customer.id);
  if (taxCase.vatId) {
    await updateTaxIdForCustomer(
      customer.id,
      taxCase.vatId,
      taxCase.address.country ?? "",
    );
  }
  const organization = organizationFor(taxCase, customer.id);
  const draft = await createInvoice(
    await applyCouponToInvoice(
      prepareInvoiceData(organization, "Tax fixture course", taxCase.quantity),
      organization,
      taxCase.quantity,
      0,
    ),
  );
  created.invoiceIds.push(draft.id);
  await addInvoiceLine(draft.id, priceId, taxCase.quantity);

  return await retrieveInvoice(draft.id);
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

async function cleanUp(
  steps: { label: string; run: () => Promise<unknown> }[],
): Promise<unknown[]> {
  const failures: unknown[] = [];
  for (const step of steps) {
    try {
      await step.run();
    } catch (error) {
      console.error(`Cleanup failed: ${step.label}`, error);
      failures.push(error);
    }
  }
  return failures;
}

/**
 * Records what Stripe Tax answers for each case the portal produces, so the
 * fake can be checked against it. Test mode only. Deletes the customers and
 * draft invoices it creates and archives the product and prices, which Stripe
 * does not let you delete once used. The prices are not the product's default
 * price, because Stripe keeps a default price active. The discounted case reuses
 * or creates the portal's own `org-discount-10` coupon and leaves it.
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
  const { deleteCustomer } = await import("@/features/billing/stripe");
  const { collectPages, STRIPE_PAGE_SIZE } = await import(
    "@/lib/integrations/stripe-pagination"
  );
  mkdirSync(TAX_FIXTURES_DIR, { recursive: true });

  const settings = await stripe.tax.settings.retrieve();
  const registrations = await collectPages((startingAfter) =>
    stripe.tax.registrations.list({
      status: "active",
      limit: STRIPE_PAGE_SIZE,
      starting_after: startingAfter,
    }),
  );
  const account: TaxAccountFixture = {
    headOffice: settings.head_office?.address.country ?? null,
    defaultTaxBehavior: settings.defaults.tax_behavior,
    registrations: registrations.map(registrationParts),
  };
  writeFixture("account", account);
  console.log("Tax settings:", JSON.stringify(account));

  const product = await stripe.products.create({
    name: "Tax fixture recorder",
  });
  const priceIds = new Map<Currency, string>();
  const created: CreatedObjects = { customerIds: [], invoiceIds: [] };
  let recordError: unknown;

  try {
    for (const taxCase of TAX_CASES) {
      let priceId = priceIds.get(taxCase.currency);
      if (!priceId) {
        priceId = (
          await stripe.prices.create({
            product: product.id,
            currency: taxCase.currency,
            unit_amount: TAX_UNIT_AMOUNT[taxCase.currency],
          })
        ).id;
        priceIds.set(taxCase.currency, priceId);
      }
      const invoice = await draftTaxInvoice(priceId, taxCase, created);
      const fixture: TaxCaseFixture = {
        case: taxCase,
        invoice: invoiceTaxParts(invoice),
      };
      writeFixture(taxCase.name, fixture);
      console.log(`${taxCase.name}:`, JSON.stringify(fixture.invoice));
    }
  } catch (error) {
    recordError = error;
  }

  const failures = await cleanUp([
    ...created.invoiceIds.map((id) => ({
      label: `delete invoice ${id}`,
      run: () => stripe.invoices.del(id),
    })),
    ...created.customerIds.map((id) => ({
      label: `delete customer ${id}`,
      run: () => deleteCustomer(id),
    })),
    ...[...priceIds.values()].map((id) => ({
      label: `archive price ${id}`,
      run: () => stripe.prices.update(id, { active: false }),
    })),
    {
      label: `archive product ${product.id}`,
      run: () => stripe.products.update(product.id, { active: false }),
    },
  ]);

  if (recordError) {
    throw recordError;
  }
  if (failures.length > 0) {
    throw new AggregateError(failures, "Recorded, but cleanup failed");
  }
}
