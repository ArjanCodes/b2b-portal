# Stripe Tax in the Stripe fake

The portal creates invoices and quotes with `automatic_tax[enabled]=true`, so Stripe Tax decides the tax. What it decides depends on the account's tax registrations, the account's default tax behavior, and the customer's address and tax IDs. The fake models that for the sales the portal makes: an electronically supplied service from a seller with an EU head office.

## Rules

| Customer                                                                                              | Tax                                                            | `taxability_reason` |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------- |
| Same country as the head office, with or without a VAT ID                                             | Head office rate                                               | `standard_rated`    |
| Other EU country, with an `eu_vat` tax ID in a valid format from a country other than the head office | 0, on the full amount                                          | `reverse_charge`    |
| Other EU country, no tax ID, seller has Union OSS or a registration there                             | Customer country rate                                          | `standard_rated`    |
| Other EU country, no tax ID, head office registration uses `small_seller`                             | Head office rate                                               | `standard_rated`    |
| Other EU country, no tax ID, none of the above                                                        | 0, `taxable_amount` 0                                          | `not_collecting`    |
| Outside the EU                                                                                        | 0, `taxable_amount` 0                                          | `not_collecting`    |
| No address                                                                                            | No taxes, `automatic_tax.status` is `requires_location_inputs` |                     |

Sources:

- Same-country sales use the local rate, and reverse charge is cross-border only: https://docs.stripe.com/tax/supported-countries/european-union
- Reverse charge follows from a tax ID and the jurisdictions: same page. Stripe Tax applies it "when the tax ID has the required number format, regardless of the government verification result", and a domestic tax ID makes the sale B2C: https://docs.stripe.com/invoicing/customer/tax-ids
- Without a registration in the customer's location, tax is zero: https://docs.stripe.com/tax/invoicing
- `not_collecting` means "You must register before collecting tax in a jurisdiction": https://docs.stripe.com/tax/zero-tax
- Small seller and Union OSS registrations: https://docs.stripe.com/tax/registering
- An unspecified price tax behavior takes the account default. `inferred_by_currency` is exclusive for USD and CAD and inclusive for all other currencies: https://docs.stripe.com/tax/products-prices-tax-codes-tax-behavior

## Default settings

The fake defaults to a head office in NL, a standard NL registration plus Union OSS, and exclusive tax behavior. Tests change this with `fake.stripe.configureTax(...)`. A reset restores the default.

- **NL plus Union OSS.** These are the live account's active registrations, read with `GET /v1/tax/registrations?status=active` on 2026-12-01: NL `standard` and NL `oss_union`. A Dutch company that sells online courses to EU consumers for more than 10,000 EUR a year must charge VAT in the customer's country, and Union OSS is how Stripe does that (registering page above).
- **Exclusive.** The portal's prices leave `tax_behavior` unspecified, so the account default applies. The order preview adds VAT on top. If the account default is inclusive or `inferred_by_currency`, EUR invoices already contain the VAT, and the preview is wrong for every taxed case.

The order preview in `src/features/orders/core.ts` applies the same rules for these registrations, without reading them from Stripe. If the registrations change, change the preview and the fake default together. The parity test compares the preview with the fake.

Nobody has checked the head office or the default tax behavior against the live account. The recorder below reads both.

## Checking the fake against real Stripe

`src/scripts/record-stripe-tax.ts` reads the account's tax settings and registrations and creates one draft invoice per case through the portal's own customer and invoice functions. It then saves the tax parts of each response to `tests/fakes/stripe/fixtures/tax/` and deletes what it created, even when a case fails. It archives the product and its prices, because Stripe does not allow a product with a price to be deleted. The prices are not the product's default price, because "the default price must be an active price" (https://docs.stripe.com/products-prices/manage-prices). The discounted case leaves the portal's `org-discount-10` coupon, which the app would create anyway. It refuses to run without a `sk_test_` key.

Use a test mode account whose Stripe Tax settings and registrations match live. Uncomment the `recordStripeTax` line in `src/scripts/runner.ts`, then run `pnpm dev:scripts --env <test mode env file>`.

`tests/fakes/stripe/tax-fixtures.test.ts` runs when the fixtures exist. It checks that the fake's default settings match the recorded account and that the fake answers each case as Stripe did. When it fails, change the fake to match Stripe, not the app.
