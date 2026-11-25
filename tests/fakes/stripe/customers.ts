import {
  asRecord,
  asString,
  asStringRecord,
  type FormValue,
} from "../encoding";
import { STRIPE_ROUTES } from "../routes";
import type { FakeReply, FakeRequest, RouteHandlers } from "../service";
import {
  expandsTo,
  invalidRequest,
  list,
  nowInSeconds,
  ok,
  resourceMissing,
  withRecord,
} from "./shared";
import type { StripeStore } from "./store";

/** Customers and the tax ids that hang off them. */

export interface AddressRecord {
  line1: string | null;
  line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
}

export interface CustomerRecord {
  id: string;
  created: number;
  name: string | null;
  email: string | null;
  description: string | null;
  address: AddressRecord | null;
  metadata: Record<string, string>;
  /** Null until the first quote, invoice line or invoice item sets it. */
  currency: string | null;
  deleted: boolean;
}

export interface TaxIdRecord {
  id: string;
  customer: string;
  type: string;
  value: string;
  created: number;
}

export interface StripeCustomerSeed {
  id?: string;
  name?: string | null;
  email?: string | null;
  address?: Partial<AddressRecord> | null;
  metadata?: Record<string, string>;
  currency?: string | null;
}

type CustomerRoutes = RouteHandlers<
  | typeof STRIPE_ROUTES.createCustomer
  | typeof STRIPE_ROUTES.getCustomer
  | typeof STRIPE_ROUTES.updateCustomer
  | typeof STRIPE_ROUTES.deleteCustomer
  | typeof STRIPE_ROUTES.listTaxIds
  | typeof STRIPE_ROUTES.createTaxId
  | typeof STRIPE_ROUTES.deleteTaxId
>;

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

export function seedCustomer(
  store: StripeStore,
  seed: StripeCustomerSeed = {},
): string {
  const id = seed.id ?? store.nextId("cus");

  store.customers.set(id, {
    id,
    created: nowInSeconds(),
    name: seed.name ?? null,
    email: seed.email ?? null,
    description: null,
    address: toAddress(seed.address ?? null),
    metadata: seed.metadata ?? {},
    currency: seed.currency ?? null,
    deleted: false,
  });

  return id;
}

export function taxIdsFor(
  store: StripeStore,
  customerId: string,
): TaxIdRecord[] {
  return [...store.taxIds.values()].filter(
    (taxId) => taxId.customer === customerId,
  );
}

export function serializeTaxId(taxId: TaxIdRecord): Record<string, unknown> {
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

function serializeCustomer(
  store: StripeStore,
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
    currency: customer.currency,
    delinquent: false,
    discount: null,
    livemode: false,
  };

  if (options.expandTaxIds) {
    base.tax_ids = list(
      taxIdsFor(store, customer.id).map(serializeTaxId),
      taxIdsUrl(customer.id),
    );
  }

  return base;
}

function taxIdsUrl(customerId: string): string {
  return `/v1/customers/${customerId}/tax_ids`;
}

function deletedCustomer(customer: CustomerRecord): Record<string, unknown> {
  return { id: customer.id, object: "customer", deleted: true };
}

function customerReply(
  store: StripeStore,
  customer: CustomerRecord,
  request: FakeRequest,
): FakeReply {
  return ok(
    serializeCustomer(store, customer, {
      expandTaxIds: expandsTo(request, "tax_ids"),
    }),
  );
}

/** Runs `handle` against the customer, or answers with Stripe's 404. */
export function withCustomer(
  store: StripeStore,
  id: string,
  handle: (customer: CustomerRecord) => FakeReply,
): FakeReply {
  return withRecord(store.customers, id, "customer", handle);
}

/** The same, except a soft-deleted customer is invisible: Stripe 404s on it. */
export function withLiveCustomer(
  store: StripeStore,
  id: string,
  handle: (customer: CustomerRecord) => FakeReply,
): FakeReply {
  return withCustomer(store, id, (customer) =>
    customer.deleted
      ? resourceMissing(`No such customer: '${id}'`)
      : handle(customer),
  );
}

/** Stripe sets a customer's currency from what it bills, never from a write. */
function rejectsCurrency(request: FakeRequest): FakeReply | null {
  return request.input.currency === undefined
    ? null
    : invalidRequest("Received unknown parameter: currency");
}

export function customerRoutes(store: StripeStore): CustomerRoutes {
  return {
    [STRIPE_ROUTES.createCustomer]: (request) => {
      const rejection = rejectsCurrency(request);

      if (rejection) {
        return rejection;
      }

      const id = store.nextId("cus");
      const customer: CustomerRecord = {
        id,
        created: nowInSeconds(),
        name: asString(request.input.name) ?? null,
        email: asString(request.input.email) ?? null,
        description: asString(request.input.description) ?? null,
        address: addressFromInput(request.input.address),
        metadata: asStringRecord(request.input.metadata),
        currency: null,
        deleted: false,
      };
      store.customers.set(id, customer);

      return customerReply(store, customer, request);
    },

    [STRIPE_ROUTES.getCustomer]: (request) =>
      withCustomer(store, request.params.id, (customer) =>
        customer.deleted
          ? ok(deletedCustomer(customer))
          : customerReply(store, customer, request),
      ),

    [STRIPE_ROUTES.updateCustomer]: (request) =>
      withLiveCustomer(store, request.params.id, (customer) => {
        const rejection = rejectsCurrency(request);

        if (rejection) {
          return rejection;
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

        return customerReply(store, customer, request);
      }),

    [STRIPE_ROUTES.deleteCustomer]: (request) =>
      withLiveCustomer(store, request.params.id, (customer) => {
        customer.deleted = true;
        return ok(deletedCustomer(customer));
      }),

    [STRIPE_ROUTES.listTaxIds]: (request) =>
      withCustomer(store, request.params.customer, (customer) =>
        ok(
          list(
            taxIdsFor(store, customer.id).map(serializeTaxId),
            taxIdsUrl(customer.id),
          ),
        ),
      ),

    [STRIPE_ROUTES.createTaxId]: (request) =>
      withCustomer(store, request.params.customer, (customer) => {
        const type = asString(request.input.type);
        const value = asString(request.input.value);

        if (!type || !value) {
          return invalidRequest("Missing required param: type or value.");
        }

        const taxId: TaxIdRecord = {
          id: store.nextId("txi"),
          customer: customer.id,
          type,
          value,
          created: nowInSeconds(),
        };
        store.taxIds.set(taxId.id, taxId);

        return ok(serializeTaxId(taxId));
      }),

    [STRIPE_ROUTES.deleteTaxId]: (request) =>
      withRecord(store.taxIds, request.params.id, "tax id", (taxId) => {
        if (taxId.customer !== request.params.customer) {
          return resourceMissing(`No such tax id: '${taxId.id}'`);
        }

        store.taxIds.delete(taxId.id);

        return ok({ id: taxId.id, object: "tax_id", deleted: true });
      }),
  };
}
