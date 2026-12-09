import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  draftTaxInvoice,
  invoiceTaxParts,
  TAX_CASES,
  TAX_FIXTURES_DIR,
  TAX_UNIT_AMOUNT,
  type TaxAccountFixture,
  type TaxCaseFixture,
} from "@/scripts/record-stripe-tax";
import { FakeServices } from "../fake-services";
import {
  DEFAULT_TAX_SETTINGS,
  isEuCountry,
  type TaxRegistration,
  type TaxSettings,
} from "./tax";

const fixturePath = (name: string) =>
  path.join(TAX_FIXTURES_DIR, `${name}.json`);
const recorded = existsSync(fixturePath("account"));

function readFixture<Fixture>(name: string): Fixture {
  return JSON.parse(readFileSync(fixturePath(name), "utf8"));
}

function registrationFrom(
  registration: TaxAccountFixture["registrations"][number],
): TaxRegistration {
  const { country, type, placeOfSupplyScheme } = registration;
  if (isEuCountry(country) && type === "oss_union") {
    return { country, type };
  }
  if (isEuCountry(country) && type === "standard") {
    return placeOfSupplyScheme === "small_seller"
      ? { country, type, smallSeller: true }
      : { country, type };
  }
  throw new Error(
    `The fake does not model a ${type} registration in ${country}. Add it to tests/fakes/stripe/tax.ts.`,
  );
}

const FAKE_TAX_BEHAVIORS: readonly string[] = [
  "exclusive",
  "inclusive",
  "inferred_by_currency",
] satisfies TaxSettings["defaultTaxBehavior"][];

// Stripe's tax behavior is an open enum; the fake models only these.
const isFakeTaxBehavior = (
  value: string,
): value is TaxSettings["defaultTaxBehavior"] =>
  FAKE_TAX_BEHAVIORS.includes(value);

function settingsFrom(account: TaxAccountFixture): TaxSettings {
  const { headOffice, defaultTaxBehavior } = account;
  if (
    !headOffice ||
    !isEuCountry(headOffice) ||
    !defaultTaxBehavior ||
    !isFakeTaxBehavior(defaultTaxBehavior)
  ) {
    throw new Error(
      `The fake needs an EU head office and a default tax behavior, got ${JSON.stringify(account)}.`,
    );
  }
  return {
    headOffice,
    defaultTaxBehavior,
    registrations: account.registrations.map(registrationFrom),
  };
}

const byCountryAndType = (left: TaxRegistration, right: TaxRegistration) =>
  `${left.country}${left.type}`.localeCompare(`${right.country}${right.type}`);

let fake: FakeServices;

beforeAll(async () => {
  fake = await new FakeServices().start();
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.reset();
});

describe.skipIf(!recorded)(
  "stripe fake tax matches recorded Stripe Tax responses (pnpm dev:scripts with recordStripeTax)",
  () => {
    it("defaults to the recorded account's tax settings", () => {
      const settings = settingsFrom(readFixture("account"));

      expect({
        ...settings,
        registrations: settings.registrations.toSorted(byCountryAndType),
      }).toEqual({
        ...DEFAULT_TAX_SETTINGS,
        registrations:
          DEFAULT_TAX_SETTINGS.registrations.toSorted(byCountryAndType),
      });
    });

    it.each(TAX_CASES.map((taxCase) => [taxCase.name, taxCase] as const))(
      "%s",
      async (name, taxCase) => {
        fake.stripe.configureTax(settingsFrom(readFixture("account")));
        const { priceId } = fake.stripe.seedProduct({
          currency: taxCase.currency,
          unitAmount: TAX_UNIT_AMOUNT[taxCase.currency],
        });

        const invoice = await draftTaxInvoice(priceId, taxCase, {
          customerIds: [],
          invoiceIds: [],
        });

        expect({ case: taxCase, invoice: invoiceTaxParts(invoice) }).toEqual(
          readFixture<TaxCaseFixture>(name),
        );
      },
    );
  },
);
