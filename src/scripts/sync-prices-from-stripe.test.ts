import { Currency } from "@prisma/client";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import type Stripe from "stripe";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { FakeServices } from "../../tests/fakes/fake-services";
import { pricesFromStripe } from "./sync-prices-from-stripe";

const MONGO_PORT = vi.hoisted(() => {
  const port = 27031;
  process.env.DATABASE_URL = `mongodb://127.0.0.1:${port}/sync_prices?replicaSet=rs0`;
  return port;
});

vi.mock("@/lib/helpers/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));

const stripePrice = (overrides: Partial<Stripe.Price>) =>
  ({
    id: "price_eur",
    active: true,
    currency: "eur",
    type: "one_time",
    unit_amount: 129900,
    ...overrides,
  }) as Stripe.Price;

const eur = stripePrice({ id: "price_eur", currency: "eur" });
const usd = stripePrice({
  id: "price_usd",
  currency: "usd",
  unit_amount: 139900,
});

describe("pricesFromStripe", () => {
  test("keeps one price per supported currency", () => {
    expect(pricesFromStripe([eur, usd])).toEqual({
      prices: [
        { stripePriceId: "price_eur", amount: 129900, currency: Currency.eur },
        { stripePriceId: "price_usd", amount: 139900, currency: Currency.usd },
      ],
    });
  });

  test("ignores inactive prices", () => {
    expect(
      pricesFromStripe([eur, stripePrice({ id: "price_old", active: false })]),
    ).toEqual({
      prices: [
        { stripePriceId: "price_eur", amount: 129900, currency: Currency.eur },
      ],
    });
  });

  test("ignores unsupported currencies", () => {
    expect(
      pricesFromStripe([stripePrice({ id: "price_gbp", currency: "gbp" })]),
    ).toEqual({ prices: [] });
  });

  test("ignores recurring prices", () => {
    expect(
      pricesFromStripe([stripePrice({ id: "price_sub", type: "recurring" })]),
    ).toEqual({ prices: [] });
  });

  test("rejects two prices in one currency", () => {
    const result = pricesFromStripe([eur, stripePrice({ id: "price_eur_2" })]);

    expect(result).toEqual({ error: expect.stringContaining("price_eur") });
    expect(result).toEqual({ error: expect.stringContaining("price_eur_2") });
  });
});

describe("syncPricesFromStripe", () => {
  let mongo: MongoMemoryReplSet;
  let fake: FakeServices;
  let db: typeof import("@/lib/db").default;
  let syncPricesFromStripe: typeof import("./sync-prices-from-stripe").syncPricesFromStripe;

  beforeAll(async () => {
    [mongo, fake] = await Promise.all([
      MongoMemoryReplSet.create({
        replSet: { name: "rs0", count: 1 },
        instanceOpts: [{ port: MONGO_PORT }],
      }),
      new FakeServices().start(),
    ]);
    process.env.STRIPE_SECRET_KEY = "sk_test_fake";
    process.env.STRIPE_API_BASE_URL = fake.stripeUrl;
    vi.resetModules();
    db = (await import("@/lib/db")).default;
    ({ syncPricesFromStripe } = await import("./sync-prices-from-stripe"));
  }, 60_000);

  afterAll(async () => {
    await db.$disconnect();
    await Promise.all([mongo.stop(), fake.stop()]);
  });

  beforeEach(async () => {
    fake.reset();
    await db.course.deleteMany();
  });

  const createCourse = (
    stripeProductId: string,
    prices: { stripePriceId: string; amount: number; currency: Currency }[],
  ) =>
    db.course.create({
      data: {
        slug: stripeProductId,
        name: stripeProductId,
        stripeProductId,
        prices,
      },
    });

  const storedPrices = async (id: string) =>
    (await db.course.findUniqueOrThrow({ where: { id } })).prices;

  const archived = {
    stripePriceId: "price_archived",
    amount: 99900,
    currency: Currency.eur,
  };

  const seedEurAndUsdProduct = () => {
    const { productId, priceId, extraPriceIds } = fake.stripe.seedProduct({
      currency: "eur",
      unitAmount: 129900,
      prices: [
        { currency: "usd", unitAmount: 139900 },
        { currency: "eur", unitAmount: 1, active: false },
      ],
    });

    return { productId, eurPriceId: priceId, usdPriceId: extraPriceIds[0] };
  };

  test("dry run reports the change and writes nothing", async () => {
    const { productId } = seedEurAndUsdProduct();
    const course = await createCourse(productId, [archived]);

    expect(await syncPricesFromStripe()).toEqual({
      synced: 1,
      skipped: 0,
      unchanged: 0,
    });
    expect(await storedPrices(course.id)).toEqual([archived]);
  });

  test("a real run stores the product's active prices and leaves placeholders alone", async () => {
    const { productId, eurPriceId, usdPriceId } = seedEurAndUsdProduct();
    const course = await createCourse(productId, [archived]);
    const placeholder = await createCourse("pending:123", []);

    expect(await syncPricesFromStripe(false)).toEqual({
      synced: 1,
      skipped: 0,
      unchanged: 0,
    });
    expect(await storedPrices(course.id)).toEqual([
      { stripePriceId: eurPriceId, amount: 129900, currency: Currency.eur },
      { stripePriceId: usdPriceId, amount: 139900, currency: Currency.usd },
    ]);
    expect(await storedPrices(placeholder.id)).toEqual([]);
  });

  test("reports a course whose prices already match as unchanged", async () => {
    const { productId, eurPriceId, usdPriceId } = seedEurAndUsdProduct();
    await createCourse(productId, [
      { stripePriceId: usdPriceId, amount: 139900, currency: Currency.usd },
      { stripePriceId: eurPriceId, amount: 129900, currency: Currency.eur },
    ]);

    expect(await syncPricesFromStripe(false)).toEqual({
      synced: 0,
      skipped: 0,
      unchanged: 1,
    });
  });

  test("clears the prices when the product has no active prices", async () => {
    const course = await createCourse("prod_without_prices", [archived]);

    await syncPricesFromStripe(false);

    expect(await storedPrices(course.id)).toEqual([]);
  });

  test("skips a course with two prices in one currency and keeps its prices", async () => {
    const { productId } = fake.stripe.seedProduct({
      currency: "eur",
      prices: [{ currency: "eur", unitAmount: 1 }],
    });
    const course = await createCourse(productId, [archived]);

    expect(await syncPricesFromStripe(false)).toEqual({
      synced: 0,
      skipped: 1,
      unchanged: 0,
    });
    expect(await storedPrices(course.id)).toEqual([archived]);
  });
});
