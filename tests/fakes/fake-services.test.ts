import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { FakeServices } from "./fake-services";
import type { RouteKey } from "./routes";

/** A name no service serves, for the route-name validation cases. */
const UNKNOWN_ROUTE = "POST /v1/nope" as RouteKey;

/**
 * The Stripe assertions deliberately go through the real Stripe SDK, so the
 * fake is exercised over the same wire format and error envelope the app uses.
 * Kajabi is exercised with plain fetch, matching its hand-rolled client.
 */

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

function kajabiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${fake.kajabiUrl}${path}`, {
    ...init,
    headers: {
      Authorization: "Bearer fake-kajabi-token-1",
      "Content-Type": "application/vnd.api+json",
      ...init.headers,
    },
  });
}

describe("stripe statefulness", () => {
  it("retrieves a customer that was just created", async () => {
    const created = await stripe.customers.create({
      name: "Acme BV",
      email: "billing@acme.test",
      address: { line1: "Keizersgracht 1", city: "Amsterdam", country: "NL" },
      metadata: { organizationId: "org_1" },
    });

    const retrieved = (await stripe.customers.retrieve(
      created.id,
    )) as Stripe.Customer;

    expect(retrieved.id).toBe(created.id);
    expect(retrieved.name).toBe("Acme BV");
    expect(retrieved.email).toBe("billing@acme.test");
    expect(retrieved.address?.city).toBe("Amsterdam");
    expect(retrieved.metadata.organizationId).toBe("org_1");
  });

  it("reflects a customer update on the next read", async () => {
    const created = await stripe.customers.create({ name: "Old name" });

    await stripe.customers.update(created.id, { name: "New name" });

    const retrieved = (await stripe.customers.retrieve(
      created.id,
    )) as Stripe.Customer;

    expect(retrieved.name).toBe("New name");
  });

  it("stores tax ids against the customer and expands them", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });

    const taxId = await stripe.customers.createTaxId(customer.id, {
      type: "eu_vat",
      value: "NL123456789B01",
    });

    const listed = await stripe.customers.listTaxIds(customer.id);
    expect(listed.data.map((entry) => entry.value)).toEqual(["NL123456789B01"]);

    const expanded = (await stripe.customers.retrieve(customer.id, {
      expand: ["tax_ids"],
    })) as Stripe.Customer;
    expect(expanded.tax_ids?.data).toHaveLength(1);

    await stripe.customers.deleteTaxId(customer.id, taxId.id);
    const afterDelete = await stripe.customers.listTaxIds(customer.id);
    expect(afterDelete.data).toHaveLength(0);
  });

  it("marks a deleted customer as deleted", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });

    await stripe.customers.del(customer.id);

    expect(fake.stripe.isCustomerDeleted(customer.id)).toBe(true);
    expect(fake.requestCount("DELETE /v1/customers/:id")).toBe(1);
  });

  it("does not expand tax ids unless asked", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });

    const retrieved = (await stripe.customers.retrieve(
      customer.id,
    )) as Stripe.Customer;

    expect(retrieved.tax_ids).toBeUndefined();
  });

  it("finds products by offer metadata and expands the default price", async () => {
    fake.stripe.seedProduct({
      metadata: { offer_id: "offer_a" },
      unitAmount: 12500,
    });
    fake.stripe.seedProduct({ metadata: { offer_id: "offer_b" } });

    const results = await stripe.products.search({
      query: "metadata['offer_id']:'offer_a'",
      expand: ["data.default_price"],
    });

    expect(results.data).toHaveLength(1);
    const price = results.data[0].default_price as Stripe.Price;
    expect(price.unit_amount).toBe(12500);
  });
});

describe("stripe invoices", () => {
  it("makes written invoice metadata visible on the next read", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const invoice = await stripe.invoices.create({ customer: customer.id });

    await stripe.invoices.update(invoice.id, {
      metadata: { fulfilled: "true" },
    });

    const retrieved = await stripe.invoices.retrieve(invoice.id);
    expect(retrieved.metadata?.fulfilled).toBe("true");
  });

  it("totals line items and applies a coupon discount", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const { priceId } = fake.stripe.seedProduct({
      name: "Software Design Mastery",
      unitAmount: 10000,
    });
    await stripe.coupons.create({
      id: "org-discount-10",
      percent_off: 10,
      duration: "forever",
    });

    const invoice = await stripe.invoices.create({
      customer: customer.id,
      collection_method: "send_invoice",
      discounts: [{ coupon: "org-discount-10" }],
    });

    await stripe.invoices.addLines(invoice.id, {
      lines: [{ pricing: { price: priceId }, quantity: 3 }],
    });

    const retrieved = await stripe.invoices.retrieve(invoice.id, {
      expand: ["lines.data"],
    });

    expect(retrieved.lines.data).toHaveLength(1);
    expect(retrieved.lines.data[0].quantity).toBe(3);
    expect(retrieved.subtotal).toBe(30000);
    expect(retrieved.total).toBe(27000);
    expect(retrieved.total_discount_amounts?.[0].amount).toBe(3000);
  });

  it("transitions status and assigns a number on finalize", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const { priceId } = fake.stripe.seedProduct({ unitAmount: 5000 });
    const invoice = await stripe.invoices.create({ customer: customer.id });
    await stripe.invoices.addLines(invoice.id, {
      lines: [{ pricing: { price: priceId }, quantity: 1 }],
    });

    expect(invoice.status).toBe("draft");

    const finalized = await stripe.invoices.finalizeInvoice(invoice.id);
    expect(finalized.status).toBe("open");
    expect(finalized.number).toBeTruthy();

    await stripe.invoices.sendInvoice(invoice.id);

    const retrieved = await stripe.invoices.retrieve(invoice.id);
    expect(retrieved.status).toBe("open");
    expect(retrieved.number).toBe(finalized.number);
    expect(retrieved.hosted_invoice_url).toBeTruthy();
  });

  it("sets auto_advance when finalize passes it, and keeps it when it does not", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const first = await stripe.invoices.create({
      customer: customer.id,
      auto_advance: false,
    });
    const second = await stripe.invoices.create({
      customer: customer.id,
      auto_advance: false,
    });

    const advanced = await stripe.invoices.finalizeInvoice(first.id, {
      auto_advance: true,
    });
    const untouched = await stripe.invoices.finalizeInvoice(second.id);

    expect(advanced.auto_advance).toBe(true);
    expect(untouched.auto_advance).toBe(false);
  });

  it("lists invoices for a customer only", async () => {
    const acme = await stripe.customers.create({ name: "Acme BV" });
    const other = await stripe.customers.create({ name: "Other BV" });
    await stripe.invoices.create({ customer: acme.id });
    await stripe.invoices.create({ customer: acme.id });
    await stripe.invoices.create({ customer: other.id });

    const invoices = await stripe.invoices.list({ customer: acme.id });

    expect(invoices.data).toHaveLength(2);
    expect(invoices.data.every((invoice) => invoice.customer === acme.id)).toBe(
      true,
    );
  });

  it("resolves a promotion code to its coupon", async () => {
    fake.stripe.seedPromotionCode({ code: "LAUNCH25", percentOff: 25 });

    const codes = await stripe.promotionCodes.list({
      code: "LAUNCH25",
      active: true,
      limit: 1,
    });

    expect(codes.data).toHaveLength(1);
    const promotion = codes.data[0].promotion;
    expect(promotion.type).toBe("coupon");
    // The coupon is not auto-expanded, so resolve it by id like the app does.
    const coupon = await stripe.coupons.retrieve(promotion.coupon as string);
    expect(coupon.percent_off).toBe(25);
    expect(codes.data[0].restrictions.first_time_transaction).toBe(false);
  });

  it("raises resource_missing for an unknown invoice", async () => {
    await expect(stripe.invoices.retrieve("in_nope")).rejects.toMatchObject({
      statusCode: 404,
      code: "resource_missing",
    });
  });
});

describe("stripe quotes", () => {
  it("walks create, finalize and accept, generating a draft invoice", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const { priceId } = fake.stripe.seedProduct({ unitAmount: 50000 });
    await stripe.coupons.create({
      id: "org-discount-15",
      percent_off: 15,
      duration: "forever",
    });

    const quote = await stripe.quotes.create({
      customer: customer.id,
      line_items: [{ price: priceId, quantity: 10 }],
      discounts: [{ coupon: "org-discount-15" }],
      collection_method: "send_invoice",
      invoice_settings: { days_until_due: 30 },
      metadata: { reference: "PO-42" },
    });

    expect(quote.status).toBe("draft");
    expect(quote.number).toBeNull();
    expect(quote.amount_subtotal).toBe(500000);
    expect(quote.amount_total).toBe(425000);

    const finalized = await stripe.quotes.finalizeQuote(quote.id);
    expect(finalized.status).toBe("open");
    expect(finalized.number).toBeTruthy();

    const accepted = await stripe.quotes.accept(quote.id, {
      expand: ["invoice"],
    });
    expect(accepted.status).toBe("accepted");

    // The expanded invoice is the draft the acceptance generated, carrying
    // the quote's lines, coupon and metadata into the store.
    const invoice = accepted.invoice as Stripe.Invoice;
    expect(invoice.status).toBe("draft");
    const record = fake.stripe.getInvoice(invoice.id);
    expect(record?.customer).toBe(customer.id);
    expect(record?.coupon).toBe("org-discount-15");
    expect(record?.metadata.reference).toBe("PO-42");
    expect(record?.lines).toEqual([
      expect.objectContaining({ price: priceId, quantity: 10 }),
    ]);
    expect(fake.stripe.getQuote(quote.id)?.invoice).toBe(invoice.id);
  });

  it("serves the PDF of a finalized quote and refuses a draft", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const quote = await stripe.quotes.create({ customer: customer.id });

    await expect(stripe.quotes.pdf(quote.id)).rejects.toMatchObject({
      type: "StripeInvalidRequestError",
      statusCode: 400,
    });

    const finalized = await stripe.quotes.finalizeQuote(quote.id);
    const chunks: Buffer[] = [];
    for await (const chunk of await stripe.quotes.pdf(quote.id)) {
      chunks.push(Buffer.from(chunk));
    }
    const text = Buffer.concat(chunks).toString("utf8");

    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text).toContain(finalized.number ?? "");
  });

  it("lists quotes for a customer only", async () => {
    const acme = await stripe.customers.create({ name: "Acme BV" });
    const other = await stripe.customers.create({ name: "Other BV" });
    await stripe.quotes.create({ customer: acme.id });
    await stripe.quotes.create({ customer: acme.id });
    await stripe.quotes.create({ customer: other.id });

    const quotes = await stripe.quotes.list({ customer: acme.id });

    expect(quotes.data).toHaveLength(2);
    expect(quotes.data.every((quote) => quote.customer === acme.id)).toBe(true);
  });

  it("lists open quotes across customers with their line items", async () => {
    const acme = await stripe.customers.create({ name: "Acme BV" });
    const other = await stripe.customers.create({ name: "Other BV" });
    const { priceId } = fake.stripe.seedProduct({
      name: "Pro Course",
      unitAmount: 50000,
    });
    const open = fake.stripe.seedQuote({
      customerId: acme.id,
      status: "open",
      lines: [{ priceId, quantity: 3 }],
    });
    fake.stripe.seedQuote({ customerId: other.id, status: "open" });
    fake.stripe.seedQuote({ customerId: acme.id, status: "canceled" });
    await stripe.quotes.create({ customer: other.id });

    const quotes = await stripe.quotes.list({
      status: "open",
      expand: ["data.line_items"],
    });

    expect(quotes.data).toHaveLength(2);
    expect(quotes.data.every((quote) => quote.status === "open")).toBe(true);
    const acmeQuote = quotes.data.find((quote) => quote.id === open);
    expect(acmeQuote?.line_items?.data).toEqual([
      expect.objectContaining({
        description: "Pro Course",
        quantity: 3,
        amount_total: 150000,
      }),
    ]);
  });

  it("paginates quotes with starting_after", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const ids = [1, 2, 3].map(() =>
      fake.stripe.seedQuote({ customerId: customer.id, status: "open" }),
    );

    const first = await stripe.quotes.list({ limit: 2 });

    expect(first.data).toHaveLength(2);
    expect(first.has_more).toBe(true);

    const second = await stripe.quotes.list({
      limit: 2,
      starting_after: first.data[1]?.id,
    });

    expect(second.data).toHaveLength(1);
    expect(second.has_more).toBe(false);
    expect(
      [...first.data, ...second.data].map((quote) => quote.id).sort(),
    ).toEqual([...ids].sort());
  });

  it("rejects accepting a quote that is still a draft", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const quote = await stripe.quotes.create({ customer: customer.id });

    await expect(stripe.quotes.accept(quote.id)).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(fake.stripe.getQuote(quote.id)?.status).toBe("draft");

    const canceled = await stripe.quotes.cancel(quote.id);
    expect(canceled.status).toBe("canceled");
  });
});

describe("stripe currency", () => {
  const MISMATCH =
    "The currency of the prices specified on the line items must match the currency of the customer.";

  async function retrieveCustomer(id: string): Promise<Stripe.Customer> {
    return (await stripe.customers.retrieve(id)) as Stripe.Customer;
  }

  function seedPrices() {
    const {
      priceId: eurPriceId,
      extraPriceIds: [usdPriceId],
    } = fake.stripe.seedProduct({
      currency: "eur",
      prices: [{ currency: "usd", unitAmount: 12000 }],
    });

    return { eurPriceId, usdPriceId };
  }

  it("leaves the customer currency null until the first quote sets it", async () => {
    const { usdPriceId } = seedPrices();
    const customer = await stripe.customers.create({ name: "Acme BV" });

    expect(customer.currency).toBeNull();

    await stripe.quotes.create({
      customer: customer.id,
      line_items: [{ price: usdPriceId, quantity: 1 }],
    });

    expect((await retrieveCustomer(customer.id)).currency).toBe("usd");
  });

  it("rejects a mismatched quote while a draft quote exists, and allows it after cancel", async () => {
    const { eurPriceId, usdPriceId } = seedPrices();
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const draft = await stripe.quotes.create({
      customer: customer.id,
      line_items: [{ price: eurPriceId, quantity: 1 }],
    });

    await expect(
      stripe.quotes.create({
        customer: customer.id,
        line_items: [{ price: usdPriceId, quantity: 1 }],
      }),
    ).rejects.toMatchObject({
      type: "StripeInvalidRequestError",
      statusCode: 400,
      message: MISMATCH,
    });

    await stripe.quotes.cancel(draft.id);

    const usdQuote = await stripe.quotes.create({
      customer: customer.id,
      line_items: [{ price: usdPriceId, quantity: 1 }],
    });

    expect(usdQuote.currency).toBe("usd");
    expect((await retrieveCustomer(customer.id)).currency).toBe("usd");
  });

  it("rejects mismatched invoice lines while a pending invoice item exists", async () => {
    const { eurPriceId, usdPriceId } = seedPrices();
    const customer = await stripe.customers.create({ name: "Acme BV" });
    await stripe.invoiceItems.create({
      customer: customer.id,
      pricing: { price: eurPriceId },
    });
    const invoice = await stripe.invoices.create({ customer: customer.id });

    await expect(
      stripe.invoices.addLines(invoice.id, {
        lines: [{ pricing: { price: usdPriceId }, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400, message: MISMATCH });
  });

  it("rejects mismatched invoice lines while an open invoice exists", async () => {
    const { eurPriceId, usdPriceId } = seedPrices();
    const customer = await stripe.customers.create({ name: "Acme BV" });
    fake.stripe.seedInvoice(
      customer.id,
      [{ priceId: eurPriceId, quantity: 1 }],
      {
        status: "open",
      },
    );
    const invoice = await stripe.invoices.create({ customer: customer.id });

    await expect(
      stripe.invoices.addLines(invoice.id, {
        lines: [{ pricing: { price: usdPriceId }, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400, message: MISMATCH });

    expect(
      (await stripe.invoices.retrieve(invoice.id)).lines.data,
    ).toHaveLength(0);
  });

  it("rejects a line that does not match the draft invoice's own currency", async () => {
    const { usdPriceId } = seedPrices();
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const invoice = await stripe.invoices.create({
      customer: customer.id,
      currency: "eur",
    });

    await expect(
      stripe.invoices.addLines(invoice.id, {
        lines: [{ pricing: { price: usdPriceId }, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400, message: MISMATCH });
  });

  it("lets a paid invoice stand while a quote in another currency flips the customer", async () => {
    const { eurPriceId, usdPriceId } = seedPrices();
    const customer = await stripe.customers.create({ name: "Acme BV" });
    fake.stripe.seedInvoice(
      customer.id,
      [{ priceId: eurPriceId, quantity: 1 }],
      {
        status: "paid",
      },
    );

    expect((await retrieveCustomer(customer.id)).currency).toBe("eur");

    await stripe.quotes.create({
      customer: customer.id,
      line_items: [{ price: usdPriceId, quantity: 1 }],
    });

    expect((await retrieveCustomer(customer.id)).currency).toBe("usd");
  });

  it("lists the prices of a product and honors the active filter", async () => {
    const {
      productId,
      priceId,
      extraPriceIds: [usdPriceId, retiredPriceId],
    } = fake.stripe.seedProduct({
      prices: [
        { currency: "usd", unitAmount: 12000 },
        { currency: "gbp", unitAmount: 9000, active: false },
      ],
    });
    fake.stripe.seedProduct();

    const all = await stripe.prices.list({ product: productId });
    const active = await stripe.prices.list({
      product: productId,
      active: true,
      limit: 100,
    });

    expect(all.data.map((price) => price.id)).toEqual([
      priceId,
      usdPriceId,
      retiredPriceId,
    ]);
    expect(active.data.map((price) => price.id)).toEqual([priceId, usdPriceId]);
    expect(active.data[1]).toMatchObject({
      currency: "usd",
      unit_amount: 12000,
      active: true,
    });
  });

  it("creates, lists pending and deletes invoice items", async () => {
    const { eurPriceId } = seedPrices();
    const acme = await stripe.customers.create({ name: "Acme BV" });
    const other = await stripe.customers.create({ name: "Other BV" });
    const item = await stripe.invoiceItems.create({
      customer: acme.id,
      pricing: { price: eurPriceId },
      quantity: 2,
    });
    await stripe.invoiceItems.create({
      customer: other.id,
      pricing: { price: eurPriceId },
    });

    expect(item).toMatchObject({ currency: "eur", quantity: 2, invoice: null });

    const pending = await stripe.invoiceItems.list({
      customer: acme.id,
      pending: true,
    });
    expect(pending.data.map((entry) => entry.id)).toEqual([item.id]);

    const deleted = await stripe.invoiceItems.del(item.id);
    expect(deleted.deleted).toBe(true);

    const after = await stripe.invoiceItems.list({
      customer: acme.id,
      pending: true,
    });
    expect(after.data).toHaveLength(0);
  });

  it("rejects currency on customer create and update", async () => {
    await expect(
      stripe.customers.create({
        name: "Acme BV",
        currency: "usd",
      } as Stripe.CustomerCreateParams),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Received unknown parameter: currency",
    });

    const customer = await stripe.customers.create({ name: "Acme BV" });

    await expect(
      stripe.customers.update(customer.id, {
        currency: "usd",
      } as Stripe.CustomerUpdateParams),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});
describe("reset", () => {
  it("clears emulated state, faults and recorded traffic", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    fake.failNext("POST /v1/customers", 1, 500);
    expect(fake.requests().length).toBeGreaterThan(0);

    fake.reset();

    expect(fake.requests()).toHaveLength(0);
    expect(fake.stripe.getCustomer(customer.id)).toBeUndefined();
    await expect(stripe.customers.retrieve(customer.id)).rejects.toMatchObject({
      statusCode: 404,
    });
    // The armed fault is gone too, so this create succeeds.
    await expect(stripe.customers.create({ name: "Fresh" })).resolves.toEqual(
      expect.objectContaining({ object: "customer" }),
    );
  });
});

describe("fault injection", () => {
  it("fails exactly the armed number of requests and then recovers", async () => {
    fake.failNext("POST /v1/customers", 2, 500);

    await expect(
      stripe.customers.create({ name: "One" }),
    ).rejects.toMatchObject({ statusCode: 500 });
    await expect(
      stripe.customers.create({ name: "Two" }),
    ).rejects.toMatchObject({ statusCode: 500 });

    const third = await stripe.customers.create({ name: "Three" });
    expect(third.name).toBe("Three");

    const recorded = fake.requests("POST /v1/customers");
    expect(recorded).toHaveLength(3);
    expect(recorded.map((entry) => entry.injectedFailure)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("honours the armed status code and leaves other routes alone", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    fake.failNext("GET /v1/customers/:id", 1, 429);

    await expect(stripe.customers.retrieve(customer.id)).rejects.toMatchObject({
      statusCode: 429,
    });
    await expect(
      stripe.customers.update(customer.id, { name: "Still works" }),
    ).resolves.toMatchObject({ name: "Still works" });
  });

  it("does not apply a fault before the state change it guards", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    const invoice = await stripe.invoices.create({ customer: customer.id });
    fake.failNext("POST /v1/invoices/:id/finalize");

    await expect(
      stripe.invoices.finalizeInvoice(invoice.id),
    ).rejects.toMatchObject({ statusCode: 500 });

    expect(fake.stripe.getInvoice(invoice.id)?.status).toBe("draft");
  });

  it("fails with the armed message in a Stripe-shaped envelope", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    fake.failNext("POST /v1/customers/:id", 1, 400, "Upgrade required.");

    await expect(
      stripe.customers.update(customer.id, { name: "Rejected" }),
    ).rejects.toMatchObject({
      statusCode: 400,
      type: "StripeInvalidRequestError",
      message: "Upgrade required.",
    });
  });

  it("rejects an unknown route name", () => {
    expect(() => fake.failNext(UNKNOWN_ROUTE)).toThrow(/Unknown fake route/);
    expect(() => fake.failNth(UNKNOWN_ROUTE, 2)).toThrow(/Unknown fake route/);
  });

  it("composes failNext and failNth on the same route", async () => {
    fake.failNext("POST /v1/customers", 2, 500);
    fake.failNth("POST /v1/customers", 3, 503);

    const statuses: number[] = [];
    for (const name of ["One", "Two", "Three", "Four", "Five"]) {
      statuses.push(
        await stripe.customers
          .create({ name })
          .then(() => 200)
          .catch((error: Stripe.errors.StripeError) => error.statusCode ?? 0),
      );
    }

    expect(statuses).toEqual([500, 500, 200, 200, 503]);
  });
});

describe("request recording", () => {
  it("records route, input and status for every request", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });

    expect(fake.requestCount("POST /v1/customers")).toBe(1);

    const recorded = fake.lastRequest("POST /v1/customers");
    expect(recorded?.status).toBe(200);
    expect(recorded?.input.name).toBe("Acme BV");
    expect(recorded?.injectedFailure).toBe(false);

    await stripe.customers.retrieve(customer.id);
    expect(fake.requests()).toHaveLength(2);
    expect(fake.requests().map((entry) => entry.route)).toEqual([
      "POST /v1/customers",
      "GET /v1/customers/:id",
    ]);
  });

  it("rejects an unknown route name instead of reporting no traffic", () => {
    expect(() => fake.requests(UNKNOWN_ROUTE)).toThrow(/Unknown fake route/);
    expect(() => fake.requestCount(UNKNOWN_ROUTE)).toThrow(
      /Unknown fake route/,
    );
    expect(() => fake.lastRequest(UNKNOWN_ROUTE)).toThrow(/Unknown fake route/);
  });

  it("records a request that matched no route, under its own path", async () => {
    const response = await fetch(`${fake.url}/v1/widgets/wid_1`);

    expect(response.status).toBe(404);
    expect(fake.requests().map((entry) => entry.route)).toEqual([
      "GET /v1/widgets/wid_1",
    ]);
    expect(fake.requests()[0].status).toBe(404);
  });
});

describe("unmatched paths", () => {
  it("answers in the envelope of the service that owns the prefix", async () => {
    const stripeMiss = await fetch(`${fake.url}/v1/widgets`);
    expect(stripeMiss.status).toBe(404);
    expect(await stripeMiss.json()).toMatchObject({
      error: { type: "invalid_request_error" },
    });

    const kajabiMiss = await fetch(`${fake.kajabiUrl}/widgets`);
    expect(kajabiMiss.status).toBe(404);
    expect(await kajabiMiss.json()).toMatchObject({
      errors: [{ status: "404" }],
    });

    const scalewayMiss = await fetch(
      `${fake.scalewayUrl}/transactional-email/v1alpha1/widgets`,
    );
    expect(scalewayMiss.status).toBe(404);
    expect(await scalewayMiss.json()).toMatchObject({ status_code: 404 });

    const teamsMiss = await fetch(`${fake.url}/teams/unknown`);
    expect(teamsMiss.status).toBe(404);
    expect(await teamsMiss.json()).toMatchObject({
      message: expect.any(String),
    });
  });

  it("answers neutrally when no service owns the prefix", async () => {
    const response = await fetch(`${fake.url}/nothing/here`);

    expect(response.status).toBe(404);
    expect(await response.json()).not.toHaveProperty("error");
  });
});

describe("kajabi", () => {
  it("issues an access token", async () => {
    const response = await fetch(`${fake.kajabiUrl}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grant_type: "client_credentials" }),
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      access_token: string;
      expires_in: number;
    };
    expect(body.access_token).toBeTruthy();
    expect(body.expires_in).toBeGreaterThan(0);
    expect(fake.kajabi.tokensIssued).toBe(1);
  });

  it("rejects unauthenticated resource calls", async () => {
    const response = await fetch(`${fake.kajabiUrl}/contacts`);
    expect(response.status).toBe(401);
  });

  it("finds a seeded contact by partial email and creates missing ones", async () => {
    fake.kajabi.seedContact({ email: "learner@acme.test", name: "Learner" });

    const search = await kajabiFetch(
      "/contacts?filter%5Bemail_contains%5D=learner%40acme.test",
    );
    const found = (await search.json()) as {
      data: { id: string; attributes: { email: string } }[];
    };
    expect(found.data).toHaveLength(1);
    expect(found.data[0].attributes.email).toBe("learner@acme.test");

    const created = await kajabiFetch("/contacts", {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "contacts",
          attributes: { name: "New", email: "new@acme.test" },
        },
      }),
    });
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as { data: { id: string } };
    expect(fake.kajabi.getContact(createdBody.data.id)?.email).toBe(
      "new@acme.test",
    );
  });

  it("grants and revokes offers, recording exactly one grant", async () => {
    const offerId = fake.kajabi.seedOffer({ title: "Design Mastery" });
    const contactId = fake.kajabi.seedContact({ email: "learner@acme.test" });

    const grant = await kajabiFetch(
      `/contacts/${contactId}/relationships/offers`,
      {
        method: "POST",
        body: JSON.stringify({
          data: [{ type: "offers", id: offerId }],
          meta: { send_customer_welcome_email: true },
        }),
      },
    );

    expect(grant.ok).toBe(true);
    expect(fake.kajabi.offersForContact(contactId)).toEqual([offerId]);
    expect(
      fake.requestCount("POST /kajabi/v1/contacts/:id/relationships/offers"),
    ).toBe(1);

    await kajabiFetch(`/contacts/${contactId}/relationships/offers`, {
      method: "DELETE",
      body: JSON.stringify({ data: [{ type: "offers", id: offerId }] }),
    });

    expect(fake.kajabi.offersForContact(contactId)).toEqual([]);
  });

  it("returns an offer with its included products", async () => {
    const productId = fake.kajabi.seedProduct({ title: "Module 1" });
    const offerId = fake.kajabi.seedOffer({
      title: "Design Mastery",
      priceInCents: 49900,
      productIds: [productId],
    });

    const response = await kajabiFetch(`/offers/${offerId}?include=products`);
    const body = (await response.json()) as {
      data: { attributes: { price_in_cents: number } };
      included: { id: string; type: string }[];
    };

    expect(body.data.attributes.price_in_cents).toBe(49900);
    expect(body.included).toEqual([
      expect.objectContaining({ id: productId, type: "products" }),
    ]);
  });

  it("injects faults on kajabi routes too", async () => {
    const contactId = fake.kajabi.seedContact({ email: "learner@acme.test" });
    fake.failNext("POST /kajabi/v1/contacts/:id/relationships/offers", 1, 502);

    const failed = await kajabiFetch(
      `/contacts/${contactId}/relationships/offers`,
      { method: "POST", body: JSON.stringify({ data: [] }) },
    );

    expect(failed.status).toBe(502);
  });
});

describe("teams", () => {
  const validCardEnvelope = {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        contentUrl: null,
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.5",
          body: [
            {
              type: "Container",
              style: "warning",
              bleed: true,
              spacing: "None",
              items: [
                {
                  type: "ColumnSet",
                  columns: [
                    {
                      type: "Column",
                      width: "auto",
                      items: [{ type: "TextBlock", text: "⚠" }],
                    },
                    {
                      type: "Column",
                      width: "stretch",
                      items: [
                        {
                          type: "TextBlock",
                          text: "Order needs approval",
                          wrap: true,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: "TextBlock",
              text: "Acme BV ordered 5 seats of Pro Course.",
              wrap: true,
            },
            {
              type: "FactSet",
              facts: [
                { title: "Organization", value: "Acme BV" },
                { title: "Seats", value: "5" },
              ],
            },
          ],
          actions: [
            {
              type: "Action.OpenUrl",
              title: "Finalize invoice",
              url: "https://dashboard.stripe.com/acct_test/invoices/in_1",
              style: "positive",
            },
          ],
        },
      },
    ],
  };

  it("accepts a valid Adaptive Card envelope with 202 and records nested text, facts and actions", async () => {
    const response = await fetch(fake.teamsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validCardEnvelope),
    });

    expect(response.status).toBe(202);
    expect(await response.text()).toBe("");
    expect(response.headers.get("x-ms-workflow-run-id")).toBeTruthy();

    expect(fake.teams.cardCount).toBe(1);
    expect(fake.teams.lastCard()).toMatchObject({
      version: "1.5",
      style: "warning",
      texts: [
        "⚠",
        "Order needs approval",
        "Acme BV ordered 5 seats of Pro Course.",
      ],
      facts: [
        { title: "Organization", value: "Acme BV" },
        { title: "Seats", value: "5" },
      ],
      actions: [
        {
          title: "Finalize invoice",
          url: "https://dashboard.stripe.com/acct_test/invoices/in_1",
          style: "positive",
        },
      ],
    });
    expect(fake.requestCount("POST /teams/webhook")).toBe(1);
  });

  it("answers 202 for any JSON body like the real trigger and records nothing for non-card JSON", async () => {
    const response = await fetch(fake.teamsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "message", attachments: [] }),
    });

    expect(response.status).toBe(202);
    expect(fake.teams.cards()).toEqual([]);
  });

  it("injects faults on the Teams webhook route and clears cards on reset", async () => {
    fake.failNext("POST /teams/webhook", 1, 503);

    const failed = await fetch(fake.teamsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validCardEnvelope),
    });
    expect(failed.status).toBe(503);
    expect(fake.teams.cardCount).toBe(0);

    const ok = await fetch(fake.teamsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validCardEnvelope),
    });
    expect(ok.status).toBe(202);
    expect(fake.teams.cardCount).toBe(1);

    fake.reset();
    expect(fake.teams.cardCount).toBe(0);
  });
});
