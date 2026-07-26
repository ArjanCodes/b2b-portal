import { randomUUID } from "node:crypto";
import {
  asArray,
  asBoolean,
  asNumber,
  asRecord,
  asString,
  asStringArray,
  asStringRecord,
  type FormValue,
} from "./encoding";
import type { FakeReply, FakeRequest, Route } from "./router";

/**
 * Stateful emulation of the slice of the Stripe REST API this app uses.
 *
 * Responses carry the fields the app actually reads plus the ids and `object`
 * discriminators the SDK needs to deserialize them. Errors are returned in
 * Stripe's envelope so the SDK raises the real error classes, and always with
 * `stripe-should-retry: false` so an injected failure is seen by the caller
 * instead of being swallowed by the SDK's automatic retries.
 */

const DEFAULT_CURRENCY = "eur";

interface AddressRecord {
  line1: string | null;
  line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
}

interface CustomerRecord {
  id: string;
  created: number;
  name: string | null;
  email: string | null;
  description: string | null;
  address: AddressRecord | null;
  metadata: Record<string, string>;
  deleted: boolean;
}

interface TaxIdRecord {
  id: string;
  customer: string;
  type: string;
  value: string;
  created: number;
}

interface PriceRecord {
  id: string;
  product: string;
  currency: string;
  unit_amount: number;
  created: number;
}

interface ProductRecord {
  id: string;
  name: string;
  description: string | null;
  images: string[];
  metadata: Record<string, string>;
  default_price: string | null;
  active: boolean;
  created: number;
}

interface InvoiceLineRecord {
  id: string;
  price: string;
  description: string;
  quantity: number;
  unit_amount: number;
  amount: number;
  currency: string;
}

interface CustomFieldRecord {
  name: string;
  value: string;
}

interface InvoiceRecord {
  id: string;
  customer: string;
  currency: string;
  status: "draft" | "open" | "paid" | "void";
  number: string | null;
  description: string | null;
  metadata: Record<string, string>;
  collection_method: string;
  due_date: number | null;
  auto_advance: boolean;
  automatic_tax: boolean;
  payment_method_types: string[];
  custom_fields: CustomFieldRecord[];
  coupon: string | null;
  lines: InvoiceLineRecord[];
  created: number;
  finalized_at: number | null;
  sent_at: number | null;
}

interface CouponRecord {
  id: string;
  name: string | null;
  percent_off: number | null;
  amount_off: number | null;
  duration: string;
  valid: boolean;
  redeem_by: number | null;
  created: number;
}

interface PromotionCodeRecord {
  id: string;
  code: string;
  coupon: string;
  active: boolean;
  first_time_transaction: boolean;
  expires_at: number | null;
  created: number;
}

interface StripeState {
  customers: Map<string, CustomerRecord>;
  taxIds: Map<string, TaxIdRecord>;
  products: Map<string, ProductRecord>;
  prices: Map<string, PriceRecord>;
  invoices: Map<string, InvoiceRecord>;
  coupons: Map<string, CouponRecord>;
  promotionCodes: Map<string, PromotionCodeRecord>;
  counters: Map<string, number>;
}

function createState(): StripeState {
  return {
    customers: new Map(),
    taxIds: new Map(),
    products: new Map(),
    prices: new Map(),
    invoices: new Map(),
    coupons: new Map(),
    promotionCodes: new Map(),
    counters: new Map(),
  };
}

export interface StripeCustomerSeed {
  id?: string;
  name?: string | null;
  email?: string | null;
  address?: Partial<AddressRecord> | null;
  metadata?: Record<string, string>;
}

export interface StripeProductSeed {
  id?: string;
  name?: string;
  description?: string | null;
  images?: string[];
  metadata?: Record<string, string>;
  priceId?: string;
  currency?: string;
  unitAmount?: number;
}

export interface StripeCouponSeed {
  id?: string;
  name?: string | null;
  percentOff?: number | null;
  amountOff?: number | null;
  duration?: string;
  valid?: boolean;
  redeemBy?: number | null;
}

export interface StripePromotionCodeSeed {
  code: string;
  id?: string;
  couponId?: string;
  percentOff?: number | null;
  active?: boolean;
  firstTimeTransaction?: boolean;
  expiresAt?: number | null;
  couponValid?: boolean;
  couponRedeemBy?: number | null;
}

/** What `seedProduct` gives back so tests can reference the generated price. */
export interface SeededProduct {
  productId: string;
  priceId: string;
}

function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function toAddress(value: Partial<AddressRecord> | null): AddressRecord | null {
  if (!value) {
    return null;
  }

  return {
    line1: value.line1 ?? null,
    line2: value.line2 ?? null,
    city: value.city ?? null,
    state: value.state ?? null,
    postal_code: value.postal_code ?? null,
    country: value.country ?? null,
  };
}

function addressFromInput(value: FormValue | undefined): AddressRecord | null {
  if (value === undefined) {
    return null;
  }

  const record = asRecord(value);
  return {
    line1: asString(record.line1) ?? null,
    line2: asString(record.line2) ?? null,
    city: asString(record.city) ?? null,
    state: asString(record.state) ?? null,
    postal_code: asString(record.postal_code) ?? null,
    country: asString(record.country) ?? null,
  };
}

function expandsTo(request: FakeRequest, field: string): boolean {
  return asStringArray(request.input.expand).some((entry) =>
    entry.includes(field),
  );
}

function stripeError(
  status: number,
  type: string,
  message: string,
  code?: string,
): FakeReply {
  return {
    status,
    body: {
      error: {
        type,
        message,
        ...(code ? { code } : {}),
      },
    },
    headers: { "stripe-should-retry": "false" },
  };
}

function resourceMissing(message: string): FakeReply {
  return stripeError(404, "invalid_request_error", message, "resource_missing");
}

function invalidRequest(message: string): FakeReply {
  return stripeError(400, "invalid_request_error", message);
}

function list(data: unknown[], url: string): Record<string, unknown> {
  return { object: "list", data, has_more: false, url };
}

export class StripeFake {
  private state = createState();

  readonly routes: Route[] = [
    {
      method: "POST",
      pattern: "/v1/customers",
      handler: (request) => this.createCustomer(request),
    },
    {
      method: "GET",
      pattern: "/v1/customers/:id",
      handler: (request) => this.retrieveCustomer(request),
    },
    {
      method: "POST",
      pattern: "/v1/customers/:id",
      handler: (request) => this.updateCustomer(request),
    },
    {
      method: "DELETE",
      pattern: "/v1/customers/:id",
      handler: (request) => this.deleteCustomer(request),
    },
    {
      method: "GET",
      pattern: "/v1/customers/:customer/tax_ids",
      handler: (request) => this.listTaxIdsRoute(request),
    },
    {
      method: "POST",
      pattern: "/v1/customers/:customer/tax_ids",
      handler: (request) => this.createTaxId(request),
    },
    {
      method: "DELETE",
      pattern: "/v1/customers/:customer/tax_ids/:id",
      handler: (request) => this.deleteTaxId(request),
    },
    // Registered before `/v1/products/:id` so the literal segment wins.
    {
      method: "GET",
      pattern: "/v1/products/search",
      handler: (request) => this.searchProducts(request),
    },
    {
      method: "GET",
      pattern: "/v1/products",
      handler: (request) => this.listProducts(request),
    },
    {
      method: "POST",
      pattern: "/v1/products",
      handler: (request) => this.createProduct(request),
    },
    {
      method: "GET",
      pattern: "/v1/products/:id",
      handler: (request) => this.retrieveProduct(request),
    },
    {
      method: "GET",
      pattern: "/v1/invoices",
      handler: (request) => this.listInvoicesRoute(request),
    },
    {
      method: "POST",
      pattern: "/v1/invoices",
      handler: (request) => this.createInvoice(request),
    },
    {
      method: "GET",
      pattern: "/v1/invoices/:id",
      handler: (request) => this.retrieveInvoice(request),
    },
    {
      method: "POST",
      pattern: "/v1/invoices/:id",
      handler: (request) => this.updateInvoice(request),
    },
    {
      method: "POST",
      pattern: "/v1/invoices/:id/add_lines",
      handler: (request) => this.addInvoiceLines(request),
    },
    {
      method: "POST",
      pattern: "/v1/invoices/:id/finalize",
      handler: (request) => this.finalizeInvoice(request),
    },
    {
      method: "POST",
      pattern: "/v1/invoices/:id/send",
      handler: (request) => this.sendInvoice(request),
    },
    {
      method: "POST",
      pattern: "/v1/coupons",
      handler: (request) => this.createCoupon(request),
    },
    {
      method: "GET",
      pattern: "/v1/coupons/:id",
      handler: (request) => this.retrieveCoupon(request),
    },
    {
      method: "GET",
      pattern: "/v1/promotion_codes",
      handler: (request) => this.listPromotionCodes(request),
    },
  ];

  reset(): void {
    this.state = createState();
  }

  /**
   * Rejects unauthenticated calls the way Stripe does, which keeps a missing or
   * empty `STRIPE_SECRET_KEY` from silently looking like a working integration.
   */
  authenticate(request: FakeRequest): FakeReply | null {
    const header = request.headers.authorization;
    if (typeof header === "string" && /^Bearer\s+\S/.test(header)) {
      return null;
    }
    return stripeError(
      401,
      "invalid_request_error",
      "You did not provide an API key.",
    );
  }

  /**
   * Stripe object ids: a prefix, then a long alphanumeric body. The body pairs a
   * per-test counter with a random segment, because the counter restarts with
   * every reset while the sandbox database does not: ids that repeat would
   * collide with rows an earlier spec left behind. The length and character set
   * match what the app validates against (the sys-admin organization form
   * rejects anything but `cus_` plus 14 or more alphanumerics).
   */
  private nextId(prefix: string): string {
    const next = (this.state.counters.get(prefix) ?? 0) + 1;
    this.state.counters.set(prefix, next);
    const unique = randomUUID().replace(/-/g, "").slice(0, 16);
    return `${prefix}_test${String(next).padStart(4, "0")}${unique}`;
  }

  seedCustomer(seed: StripeCustomerSeed = {}): string {
    const id = seed.id ?? this.nextId("cus");
    this.state.customers.set(id, {
      id,
      created: nowInSeconds(),
      name: seed.name ?? null,
      email: seed.email ?? null,
      description: null,
      address: toAddress(seed.address ?? null),
      metadata: seed.metadata ?? {},
      deleted: false,
    });
    return id;
  }

  seedProduct(seed: StripeProductSeed = {}): SeededProduct {
    const productId = seed.id ?? this.nextId("prod");
    const priceId = seed.priceId ?? this.nextId("price");

    this.state.prices.set(priceId, {
      id: priceId,
      product: productId,
      currency: seed.currency ?? DEFAULT_CURRENCY,
      unit_amount: seed.unitAmount ?? 10000,
      created: nowInSeconds(),
    });

    this.state.products.set(productId, {
      id: productId,
      name: seed.name ?? `Fake product ${productId}`,
      description: seed.description ?? null,
      images: seed.images ?? [],
      metadata: seed.metadata ?? {},
      default_price: priceId,
      active: true,
      created: nowInSeconds(),
    });

    return { productId, priceId };
  }

  seedCoupon(seed: StripeCouponSeed = {}): string {
    const id = seed.id ?? this.nextId("coupon");
    this.state.coupons.set(id, {
      id,
      name: seed.name ?? null,
      percent_off: seed.percentOff ?? null,
      amount_off: seed.amountOff ?? null,
      duration: seed.duration ?? "forever",
      valid: seed.valid ?? true,
      redeem_by: seed.redeemBy ?? null,
      created: nowInSeconds(),
    });
    return id;
  }

  seedPromotionCode(seed: StripePromotionCodeSeed): string {
    const couponId =
      seed.couponId ??
      this.seedCoupon({
        percentOff: seed.percentOff ?? 10,
        valid: seed.couponValid ?? true,
        redeemBy: seed.couponRedeemBy ?? null,
      });

    const id = seed.id ?? this.nextId("promo");
    this.state.promotionCodes.set(id, {
      id,
      code: seed.code,
      coupon: couponId,
      active: seed.active ?? true,
      first_time_transaction: seed.firstTimeTransaction ?? false,
      expires_at: seed.expiresAt ?? null,
      created: nowInSeconds(),
    });
    return id;
  }

  seedInvoice(
    customerId: string,
    lines: { priceId: string; quantity: number }[] = [],
  ): string {
    const invoice = this.newInvoice(customerId);
    for (const line of lines) {
      this.appendLine(invoice, line.priceId, line.quantity);
    }
    return invoice.id;
  }

  getCustomer(id: string): CustomerRecord | undefined {
    return this.state.customers.get(id);
  }

  isCustomerDeleted(id: string): boolean {
    return this.state.customers.get(id)?.deleted ?? false;
  }

  listTaxIds(customerId: string): TaxIdRecord[] {
    return [...this.state.taxIds.values()].filter(
      (taxId) => taxId.customer === customerId,
    );
  }

  getProduct(id: string): ProductRecord | undefined {
    return this.state.products.get(id);
  }

  getPrice(id: string): PriceRecord | undefined {
    return this.state.prices.get(id);
  }

  getInvoice(id: string): InvoiceRecord | undefined {
    return this.state.invoices.get(id);
  }

  listInvoices(customerId?: string): InvoiceRecord[] {
    const invoices = [...this.state.invoices.values()];
    return customerId
      ? invoices.filter((invoice) => invoice.customer === customerId)
      : invoices;
  }

  getCoupon(id: string): CouponRecord | undefined {
    return this.state.coupons.get(id);
  }

  getPromotionCode(id: string): PromotionCodeRecord | undefined {
    return this.state.promotionCodes.get(id);
  }

  private serializeCustomer(
    customer: CustomerRecord,
    options: { expandTaxIds: boolean },
  ): Record<string, unknown> {
    const base: Record<string, unknown> = {
      id: customer.id,
      object: "customer",
      created: customer.created,
      name: customer.name,
      email: customer.email,
      description: customer.description,
      address: customer.address,
      metadata: customer.metadata,
      currency: null,
      delinquent: false,
      discount: null,
      livemode: false,
    };

    if (options.expandTaxIds) {
      base.tax_ids = list(
        this.listTaxIds(customer.id).map((taxId) => this.serializeTaxId(taxId)),
        `/v1/customers/${customer.id}/tax_ids`,
      );
    }

    return base;
  }

  private serializeTaxId(taxId: TaxIdRecord): Record<string, unknown> {
    return {
      id: taxId.id,
      object: "tax_id",
      created: taxId.created,
      customer: taxId.customer,
      country: null,
      type: taxId.type,
      value: taxId.value,
      livemode: false,
      verification: {
        status: "verified",
        verified_address: null,
        verified_name: null,
      },
    };
  }

  private serializePrice(price: PriceRecord): Record<string, unknown> {
    return {
      id: price.id,
      object: "price",
      active: true,
      created: price.created,
      currency: price.currency,
      product: price.product,
      type: "one_time",
      unit_amount: price.unit_amount,
      unit_amount_decimal: String(price.unit_amount),
      livemode: false,
      metadata: {},
      currency_options: {
        [price.currency]: {
          unit_amount: price.unit_amount,
          unit_amount_decimal: String(price.unit_amount),
        },
      },
    };
  }

  private serializeProduct(
    product: ProductRecord,
    options: { expandDefaultPrice: boolean },
  ): Record<string, unknown> {
    const price = product.default_price
      ? this.state.prices.get(product.default_price)
      : undefined;

    return {
      id: product.id,
      object: "product",
      active: product.active,
      created: product.created,
      name: product.name,
      description: product.description,
      images: product.images,
      metadata: product.metadata,
      livemode: false,
      default_price:
        options.expandDefaultPrice && price
          ? this.serializePrice(price)
          : product.default_price,
    };
  }

  private discountAmount(invoice: InvoiceRecord, subtotal: number): number {
    if (!invoice.coupon) {
      return 0;
    }

    const coupon = this.state.coupons.get(invoice.coupon);
    if (!coupon) {
      return 0;
    }

    if (coupon.percent_off != null) {
      return Math.round((subtotal * coupon.percent_off) / 100);
    }

    return Math.min(coupon.amount_off ?? 0, subtotal);
  }

  private serializeInvoice(invoice: InvoiceRecord): Record<string, unknown> {
    const subtotal = invoice.lines.reduce((sum, line) => sum + line.amount, 0);
    const discount = this.discountAmount(invoice, subtotal);
    const total = subtotal - discount;

    return {
      id: invoice.id,
      object: "invoice",
      created: invoice.created,
      customer: invoice.customer,
      currency: invoice.currency,
      status: invoice.status,
      number: invoice.number,
      description: invoice.description,
      metadata: invoice.metadata,
      collection_method: invoice.collection_method,
      due_date: invoice.due_date,
      auto_advance: invoice.auto_advance,
      automatic_tax: { enabled: invoice.automatic_tax, status: null },
      payment_settings: {
        payment_method_types: invoice.payment_method_types,
      },
      custom_fields: invoice.custom_fields.length
        ? invoice.custom_fields
        : null,
      discounts: invoice.coupon ? [`di_${invoice.id}`] : [],
      total_discount_amounts: invoice.coupon
        ? [{ amount: discount, discount: `di_${invoice.id}` }]
        : [],
      subtotal,
      subtotal_excluding_tax: subtotal,
      tax: 0,
      total,
      total_excluding_tax: total,
      amount_due: total,
      amount_paid: 0,
      amount_remaining: total,
      attempted: false,
      livemode: false,
      hosted_invoice_url:
        invoice.status === "draft"
          ? null
          : `https://fake.stripe.local/invoices/${invoice.id}`,
      invoice_pdf:
        invoice.status === "draft"
          ? null
          : `https://fake.stripe.local/invoices/${invoice.id}.pdf`,
      status_transitions: {
        finalized_at: invoice.finalized_at,
        marked_uncollectible_at: null,
        paid_at: null,
        voided_at: null,
      },
      lines: list(
        invoice.lines.map((line) => this.serializeLine(invoice, line)),
        `/v1/invoices/${invoice.id}/lines`,
      ),
    };
  }

  private serializeLine(
    invoice: InvoiceRecord,
    line: InvoiceLineRecord,
  ): Record<string, unknown> {
    const price = this.state.prices.get(line.price);

    return {
      id: line.id,
      object: "line_item",
      amount: line.amount,
      currency: line.currency,
      description: line.description,
      quantity: line.quantity,
      invoice: invoice.id,
      livemode: false,
      metadata: {},
      unit_amount_excluding_tax: String(line.unit_amount),
      amount_excluding_tax: line.amount,
      discountable: true,
      price: price ? this.serializePrice(price) : null,
    };
  }

  private serializeCoupon(coupon: CouponRecord): Record<string, unknown> {
    return {
      id: coupon.id,
      object: "coupon",
      created: coupon.created,
      name: coupon.name,
      percent_off: coupon.percent_off,
      amount_off: coupon.amount_off,
      currency: coupon.amount_off == null ? null : DEFAULT_CURRENCY,
      duration: coupon.duration,
      valid: coupon.valid,
      redeem_by: coupon.redeem_by,
      max_redemptions: null,
      times_redeemed: 0,
      livemode: false,
      metadata: {},
    };
  }

  private serializePromotionCode(
    promotionCode: PromotionCodeRecord,
  ): Record<string, unknown> {
    const coupon = this.state.coupons.get(promotionCode.coupon);

    return {
      id: promotionCode.id,
      object: "promotion_code",
      created: promotionCode.created,
      code: promotionCode.code,
      active: promotionCode.active,
      customer: null,
      expires_at: promotionCode.expires_at,
      max_redemptions: null,
      times_redeemed: 0,
      livemode: false,
      metadata: {},
      restrictions: {
        first_time_transaction: promotionCode.first_time_transaction,
        minimum_amount: null,
        minimum_amount_currency: null,
      },
      coupon: coupon ? this.serializeCoupon(coupon) : promotionCode.coupon,
    };
  }

  private createCustomer(request: FakeRequest): FakeReply {
    const id = this.nextId("cus");

    this.state.customers.set(id, {
      id,
      created: nowInSeconds(),
      name: asString(request.input.name) ?? null,
      email: asString(request.input.email) ?? null,
      description: asString(request.input.description) ?? null,
      address: addressFromInput(request.input.address),
      metadata: asStringRecord(request.input.metadata),
      deleted: false,
    });

    return this.customerReply(id, request);
  }

  private customerReply(id: string, request: FakeRequest): FakeReply {
    const customer = this.state.customers.get(id);
    if (!customer) {
      return resourceMissing(`No such customer: '${id}'`);
    }

    return {
      status: 200,
      body: this.serializeCustomer(customer, {
        expandTaxIds: expandsTo(request, "tax_ids"),
      }),
    };
  }

  private retrieveCustomer(request: FakeRequest): FakeReply {
    const customer = this.state.customers.get(request.params.id);

    if (!customer) {
      return resourceMissing(`No such customer: '${request.params.id}'`);
    }

    if (customer.deleted) {
      return {
        status: 200,
        body: { id: customer.id, object: "customer", deleted: true },
      };
    }

    return this.customerReply(customer.id, request);
  }

  private updateCustomer(request: FakeRequest): FakeReply {
    const customer = this.state.customers.get(request.params.id);

    if (!customer || customer.deleted) {
      return resourceMissing(`No such customer: '${request.params.id}'`);
    }

    const name = asString(request.input.name);
    const email = asString(request.input.email);
    const description = asString(request.input.description);

    if (name !== undefined) {
      customer.name = name;
    }
    if (email !== undefined) {
      customer.email = email;
    }
    if (description !== undefined) {
      customer.description = description;
    }
    if (request.input.address !== undefined) {
      customer.address = addressFromInput(request.input.address);
    }
    if (request.input.metadata !== undefined) {
      customer.metadata = {
        ...customer.metadata,
        ...asStringRecord(request.input.metadata),
      };
    }

    return this.customerReply(customer.id, request);
  }

  private deleteCustomer(request: FakeRequest): FakeReply {
    const customer = this.state.customers.get(request.params.id);

    if (!customer) {
      return resourceMissing(`No such customer: '${request.params.id}'`);
    }

    customer.deleted = true;

    return {
      status: 200,
      body: { id: customer.id, object: "customer", deleted: true },
    };
  }

  private listTaxIdsRoute(request: FakeRequest): FakeReply {
    const customerId = request.params.customer;

    if (!this.state.customers.has(customerId)) {
      return resourceMissing(`No such customer: '${customerId}'`);
    }

    return {
      status: 200,
      body: list(
        this.listTaxIds(customerId).map((taxId) => this.serializeTaxId(taxId)),
        `/v1/customers/${customerId}/tax_ids`,
      ),
    };
  }

  private createTaxId(request: FakeRequest): FakeReply {
    const customerId = request.params.customer;

    if (!this.state.customers.has(customerId)) {
      return resourceMissing(`No such customer: '${customerId}'`);
    }

    const type = asString(request.input.type);
    const value = asString(request.input.value);

    if (!type || !value) {
      return invalidRequest("Missing required param: type or value.");
    }

    const id = this.nextId("txi");
    const taxId: TaxIdRecord = {
      id,
      customer: customerId,
      type,
      value,
      created: nowInSeconds(),
    };
    this.state.taxIds.set(id, taxId);

    return { status: 200, body: this.serializeTaxId(taxId) };
  }

  private deleteTaxId(request: FakeRequest): FakeReply {
    const taxId = this.state.taxIds.get(request.params.id);

    if (!taxId || taxId.customer !== request.params.customer) {
      return resourceMissing(`No such tax id: '${request.params.id}'`);
    }

    this.state.taxIds.delete(taxId.id);

    return {
      status: 200,
      body: { id: taxId.id, object: "tax_id", deleted: true },
    };
  }

  private createProduct(request: FakeRequest): FakeReply {
    const id = this.nextId("prod");
    const priceInput = asRecord(request.input.default_price_data);
    let defaultPrice: string | null = null;

    if (Object.keys(priceInput).length > 0) {
      const priceId = this.nextId("price");
      this.state.prices.set(priceId, {
        id: priceId,
        product: id,
        currency: asString(priceInput.currency) ?? DEFAULT_CURRENCY,
        unit_amount: asNumber(priceInput.unit_amount) ?? 0,
        created: nowInSeconds(),
      });
      defaultPrice = priceId;
    }

    this.state.products.set(id, {
      id,
      name: asString(request.input.name) ?? id,
      description: asString(request.input.description) ?? null,
      images: asStringArray(request.input.images),
      metadata: asStringRecord(request.input.metadata),
      default_price: defaultPrice,
      active: true,
      created: nowInSeconds(),
    });

    return this.productReply(id, request);
  }

  private productReply(id: string, request: FakeRequest): FakeReply {
    const product = this.state.products.get(id);
    if (!product) {
      return resourceMissing(`No such product: '${id}'`);
    }

    return {
      status: 200,
      body: this.serializeProduct(product, {
        expandDefaultPrice: expandsTo(request, "default_price"),
      }),
    };
  }

  private retrieveProduct(request: FakeRequest): FakeReply {
    if (!this.state.products.has(request.params.id)) {
      return resourceMissing(`No such product: '${request.params.id}'`);
    }
    return this.productReply(request.params.id, request);
  }

  private listProducts(request: FakeRequest): FakeReply {
    const expandDefaultPrice = expandsTo(request, "default_price");

    return {
      status: 200,
      body: list(
        [...this.state.products.values()].map((product) =>
          this.serializeProduct(product, { expandDefaultPrice }),
        ),
        "/v1/products",
      ),
    };
  }

  /**
   * Supports the one search dialect the app uses: `metadata['key']:'value'`,
   * optionally joined with ` AND `.
   */
  private searchProducts(request: FakeRequest): FakeReply {
    const query = asString(request.input.query) ?? "";
    const expandDefaultPrice = expandsTo(request, "default_price");
    const clauses = [...query.matchAll(/metadata\['([^']+)'\]:'([^']*)'/g)].map(
      (match) => [match[1], match[2]] as const,
    );

    const matches = [...this.state.products.values()].filter((product) =>
      clauses.every(([key, value]) => product.metadata[key] === value),
    );

    return {
      status: 200,
      body: {
        object: "search_result",
        url: "/v1/products/search",
        has_more: false,
        next_page: null,
        data: matches.map((product) =>
          this.serializeProduct(product, { expandDefaultPrice }),
        ),
      },
    };
  }

  private newInvoice(customerId: string): InvoiceRecord {
    const invoice: InvoiceRecord = {
      id: this.nextId("in"),
      customer: customerId,
      currency: DEFAULT_CURRENCY,
      status: "draft",
      number: null,
      description: null,
      metadata: {},
      collection_method: "charge_automatically",
      due_date: null,
      auto_advance: false,
      automatic_tax: false,
      payment_method_types: [],
      custom_fields: [],
      coupon: null,
      lines: [],
      created: nowInSeconds(),
      finalized_at: null,
      sent_at: null,
    };
    this.state.invoices.set(invoice.id, invoice);
    return invoice;
  }

  private appendLine(
    invoice: InvoiceRecord,
    priceId: string,
    quantity: number,
  ): FakeReply | null {
    const price = this.state.prices.get(priceId);

    if (!price) {
      return resourceMissing(`No such price: '${priceId}'`);
    }

    const product = this.state.products.get(price.product);

    invoice.currency = price.currency;
    invoice.lines.push({
      id: this.nextId("il"),
      price: price.id,
      description: product ? `${quantity} x ${product.name}` : price.id,
      quantity,
      unit_amount: price.unit_amount,
      amount: price.unit_amount * quantity,
      currency: price.currency,
    });

    return null;
  }

  private createInvoice(request: FakeRequest): FakeReply {
    const customerId = asString(request.input.customer);

    if (!customerId) {
      return invalidRequest("Missing required param: customer.");
    }

    const customer = this.state.customers.get(customerId);
    if (!customer || customer.deleted) {
      return resourceMissing(`No such customer: '${customerId}'`);
    }

    const invoice = this.newInvoice(customerId);

    invoice.description = asString(request.input.description) ?? null;
    invoice.due_date = asNumber(request.input.due_date) ?? null;
    invoice.collection_method =
      asString(request.input.collection_method) ?? "charge_automatically";
    invoice.auto_advance = asBoolean(request.input.auto_advance) ?? false;
    invoice.automatic_tax =
      asBoolean(asRecord(request.input.automatic_tax).enabled) ?? false;
    invoice.payment_method_types = asStringArray(
      asRecord(request.input.payment_settings).payment_method_types,
    );
    invoice.metadata = asStringRecord(request.input.metadata);
    invoice.custom_fields = asArray(request.input.custom_fields).flatMap(
      (field) => {
        const record = asRecord(field);
        const name = asString(record.name);
        const value = asString(record.value);
        return name && value ? [{ name, value }] : [];
      },
    );

    const discount = asArray(request.input.discounts)
      .map((entry) => asString(asRecord(entry).coupon))
      .find((coupon): coupon is string => Boolean(coupon));

    if (discount) {
      if (!this.state.coupons.has(discount)) {
        return resourceMissing(`No such coupon: '${discount}'`);
      }
      invoice.coupon = discount;
    }

    return { status: 200, body: this.serializeInvoice(invoice) };
  }

  private retrieveInvoice(request: FakeRequest): FakeReply {
    const invoice = this.state.invoices.get(request.params.id);

    if (!invoice) {
      return resourceMissing(`No such invoice: '${request.params.id}'`);
    }

    return { status: 200, body: this.serializeInvoice(invoice) };
  }

  private updateInvoice(request: FakeRequest): FakeReply {
    const invoice = this.state.invoices.get(request.params.id);

    if (!invoice) {
      return resourceMissing(`No such invoice: '${request.params.id}'`);
    }

    if (request.input.metadata !== undefined) {
      invoice.metadata = {
        ...invoice.metadata,
        ...asStringRecord(request.input.metadata),
      };
    }

    const description = asString(request.input.description);
    if (description !== undefined) {
      invoice.description = description;
    }

    const dueDate = asNumber(request.input.due_date);
    if (dueDate !== undefined) {
      invoice.due_date = dueDate;
    }

    return { status: 200, body: this.serializeInvoice(invoice) };
  }

  private addInvoiceLines(request: FakeRequest): FakeReply {
    const invoice = this.state.invoices.get(request.params.id);

    if (!invoice) {
      return resourceMissing(`No such invoice: '${request.params.id}'`);
    }

    if (invoice.status !== "draft") {
      return invalidRequest(
        `Invoice ${invoice.id} is no longer a draft and cannot be modified.`,
      );
    }

    for (const entry of asArray(request.input.lines)) {
      const line = asRecord(entry);
      const priceId = asString(line.price);

      if (!priceId) {
        return invalidRequest("Missing required param: lines[0][price].");
      }

      const failure = this.appendLine(
        invoice,
        priceId,
        asNumber(line.quantity) ?? 1,
      );

      if (failure) {
        return failure;
      }
    }

    return { status: 200, body: this.serializeInvoice(invoice) };
  }

  private finalizeInvoice(request: FakeRequest): FakeReply {
    const invoice = this.state.invoices.get(request.params.id);

    if (!invoice) {
      return resourceMissing(`No such invoice: '${request.params.id}'`);
    }

    if (invoice.status !== "draft") {
      return invalidRequest(`Invoice ${invoice.id} is already finalized.`);
    }

    invoice.status = "open";
    invoice.finalized_at = nowInSeconds();
    invoice.number = `FAKE-${invoice.id.replace("in_", "")}`;

    return { status: 200, body: this.serializeInvoice(invoice) };
  }

  private sendInvoice(request: FakeRequest): FakeReply {
    const invoice = this.state.invoices.get(request.params.id);

    if (!invoice) {
      return resourceMissing(`No such invoice: '${request.params.id}'`);
    }

    // Stripe finalizes a draft invoice as part of sending it.
    if (invoice.status === "draft") {
      invoice.status = "open";
      invoice.finalized_at = nowInSeconds();
      invoice.number = `FAKE-${invoice.id.replace("in_", "")}`;
    }

    invoice.sent_at = nowInSeconds();

    return { status: 200, body: this.serializeInvoice(invoice) };
  }

  private listInvoicesRoute(request: FakeRequest): FakeReply {
    const customerId = asString(request.input.customer);
    const limit = asNumber(request.input.limit) ?? 10;

    const invoices = this.listInvoices(customerId)
      .sort((left, right) => right.created - left.created)
      .slice(0, limit);

    return {
      status: 200,
      body: list(
        invoices.map((invoice) => this.serializeInvoice(invoice)),
        "/v1/invoices",
      ),
    };
  }

  private createCoupon(request: FakeRequest): FakeReply {
    const id = asString(request.input.id) ?? this.nextId("coupon");

    if (this.state.coupons.has(id)) {
      return invalidRequest(`Coupon already exists: '${id}'`);
    }

    const coupon: CouponRecord = {
      id,
      name: asString(request.input.name) ?? null,
      percent_off: asNumber(request.input.percent_off) ?? null,
      amount_off: asNumber(request.input.amount_off) ?? null,
      duration: asString(request.input.duration) ?? "once",
      valid: true,
      redeem_by: asNumber(request.input.redeem_by) ?? null,
      created: nowInSeconds(),
    };
    this.state.coupons.set(id, coupon);

    return { status: 200, body: this.serializeCoupon(coupon) };
  }

  private retrieveCoupon(request: FakeRequest): FakeReply {
    const coupon = this.state.coupons.get(request.params.id);

    if (!coupon) {
      return resourceMissing(`No such coupon: '${request.params.id}'`);
    }

    return { status: 200, body: this.serializeCoupon(coupon) };
  }

  private listPromotionCodes(request: FakeRequest): FakeReply {
    const code = asString(request.input.code);
    const active = asBoolean(request.input.active);
    const limit = asNumber(request.input.limit) ?? 10;

    const matches = [...this.state.promotionCodes.values()]
      .filter((promotionCode) => (code ? promotionCode.code === code : true))
      .filter((promotionCode) =>
        active === undefined ? true : promotionCode.active === active,
      )
      .slice(0, limit);

    return {
      status: 200,
      body: list(
        matches.map((promotionCode) =>
          this.serializePromotionCode(promotionCode),
        ),
        "/v1/promotion_codes",
      ),
    };
  }
}
