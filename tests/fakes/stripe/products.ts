import {
  asBoolean,
  asNumber,
  asRecord,
  asString,
  asStringArray,
  asStringRecord,
} from "../encoding";
import { STRIPE_ROUTES } from "../routes";
import type { RouteHandlers } from "../service";
import {
  DEFAULT_CURRENCY,
  expandsTo,
  list,
  nowInSeconds,
  ok,
  paginate,
  withRecord,
} from "./shared";
import type { StripeStore } from "./store";

/** Products and the prices that belong to them. */

export interface PriceRecord {
  id: string;
  product: string;
  currency: string;
  unit_amount: number;
  active: boolean;
  created: number;
}

export interface ProductRecord {
  id: string;
  name: string;
  description: string | null;
  images: string[];
  metadata: Record<string, string>;
  default_price: string | null;
  active: boolean;
  created: number;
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
  /** Prices on top of the default one, for a product sold in more currencies. */
  prices?: { currency: string; unitAmount: number; active?: boolean }[];
}

/** What `seedProduct` gives back so tests can reference the generated price. */
export interface SeededProduct {
  productId: string;
  priceId: string;
  /** The ids of `seed.prices`, in the same order. */
  extraPriceIds: string[];
}

type ProductRoutes = RouteHandlers<
  | typeof STRIPE_ROUTES.searchProducts
  | typeof STRIPE_ROUTES.listProducts
  | typeof STRIPE_ROUTES.createProduct
  | typeof STRIPE_ROUTES.getProduct
  | typeof STRIPE_ROUTES.listPrices
>;

export function seedProduct(
  store: StripeStore,
  seed: StripeProductSeed = {},
): SeededProduct {
  const productId = seed.id ?? store.nextId("prod");
  const priceId = seed.priceId ?? store.nextId("price");

  store.prices.set(priceId, {
    id: priceId,
    product: productId,
    currency: seed.currency ?? DEFAULT_CURRENCY,
    unit_amount: seed.unitAmount ?? 10000,
    active: true,
    created: nowInSeconds(),
  });

  const extraPriceIds = (seed.prices ?? []).map((extra) => {
    const id = store.nextId("price");
    store.prices.set(id, {
      id,
      product: productId,
      currency: extra.currency,
      unit_amount: extra.unitAmount,
      active: extra.active ?? true,
      created: nowInSeconds(),
    });
    return id;
  });

  store.products.set(productId, {
    id: productId,
    name: seed.name ?? `Fake product ${productId}`,
    description: seed.description ?? null,
    images: seed.images ?? [],
    metadata: seed.metadata ?? {},
    default_price: priceId,
    active: true,
    created: nowInSeconds(),
  });

  return { productId, priceId, extraPriceIds };
}

export function serializePrice(price: PriceRecord): Record<string, unknown> {
  return {
    id: price.id,
    object: "price",
    active: price.active,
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

function serializeProduct(
  store: StripeStore,
  product: ProductRecord,
  options: { expandDefaultPrice: boolean },
): Record<string, unknown> {
  const price = product.default_price
    ? store.prices.get(product.default_price)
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
        ? serializePrice(price)
        : product.default_price,
  };
}

export function productRoutes(store: StripeStore): ProductRoutes {
  return {
    /**
     * Supports the one search dialect the app uses: `metadata['key']:'value'`,
     * optionally joined with ` AND `.
     */
    [STRIPE_ROUTES.searchProducts]: (request) => {
      const query = asString(request.input.query) ?? "";
      const expandDefaultPrice = expandsTo(request, "default_price");
      const clauses = [
        ...query.matchAll(/metadata\['([^']+)'\]:'([^']*)'/g),
      ].map((match) => [match[1], match[2]] as const);

      const matches = [...store.products.values()].filter((product) =>
        clauses.every(([key, value]) => product.metadata[key] === value),
      );

      return ok({
        object: "search_result",
        url: "/v1/products/search",
        has_more: false,
        next_page: null,
        data: matches.map((product) =>
          serializeProduct(store, product, { expandDefaultPrice }),
        ),
      });
    },

    [STRIPE_ROUTES.listProducts]: (request) => {
      const expandDefaultPrice = expandsTo(request, "default_price");

      return ok(
        list(
          [...store.products.values()].map((product) =>
            serializeProduct(store, product, { expandDefaultPrice }),
          ),
          "/v1/products",
        ),
      );
    },

    [STRIPE_ROUTES.createProduct]: (request) => {
      const id = store.nextId("prod");
      const priceInput = asRecord(request.input.default_price_data);
      let defaultPrice: string | null = null;

      if (Object.keys(priceInput).length > 0) {
        const priceId = store.nextId("price");
        store.prices.set(priceId, {
          id: priceId,
          product: id,
          currency: asString(priceInput.currency) ?? DEFAULT_CURRENCY,
          unit_amount: asNumber(priceInput.unit_amount) ?? 0,
          active: true,
          created: nowInSeconds(),
        });
        defaultPrice = priceId;
      }

      const product: ProductRecord = {
        id,
        name: asString(request.input.name) ?? id,
        description: asString(request.input.description) ?? null,
        images: asStringArray(request.input.images),
        metadata: asStringRecord(request.input.metadata),
        default_price: defaultPrice,
        active: true,
        created: nowInSeconds(),
      };
      store.products.set(id, product);

      return ok(
        serializeProduct(store, product, {
          expandDefaultPrice: expandsTo(request, "default_price"),
        }),
      );
    },

    [STRIPE_ROUTES.listPrices]: (request) => {
      const productId = asString(request.input.product);
      const active = asBoolean(request.input.active);
      const limit = asNumber(request.input.limit) ?? 10;

      const { page, hasMore } = paginate(
        [...store.prices.values()].filter(
          (price) =>
            (!productId || price.product === productId) &&
            (active === undefined || price.active === active),
        ),
        limit,
        asString(request.input.starting_after),
      );

      return ok(list(page.map(serializePrice), "/v1/prices", hasMore));
    },

    [STRIPE_ROUTES.getProduct]: (request) =>
      withRecord(store.products, request.params.id, "product", (product) =>
        ok(
          serializeProduct(store, product, {
            expandDefaultPrice: expandsTo(request, "default_price"),
          }),
        ),
      ),
  };
}
