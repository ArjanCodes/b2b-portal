/**
 * Driving the self-serve signup form.
 *
 * Signup posts the billing country and the VAT id straight to Stripe, so both
 * have to be real values rather than placeholders. The form itself is the only
 * entry point to `provisionOrganization`, which is why more than one spec fills
 * it in.
 */

import { expect, type Page } from "@playwright/test";
import { DEFAULT_ADMIN_PASSWORD } from "./organizations";

/** Signup posts the billing country straight to Stripe, so it must be real. */
export const SIGNUP_COUNTRY = { name: "Netherlands", alpha2: "NL" };

export type SignupCountry = typeof SIGNUP_COUNTRY;

export type SignupDetails = {
  name: string;
  email: string;
  organizationName: string;
  /** An EU country enables the VAT field, which registers a Stripe tax id. */
  taxId?: string;
  country?: SignupCountry;
};

/**
 * The billing country lives in a popover-backed command list, not a `<select>`.
 * Each option shows an emoji flag, the country name and its ISO code. The flag
 * is aria-hidden, so the option's accessible name starts with the country name.
 */
export async function selectCountry(
  page: Page,
  { name, alpha2 }: SignupCountry,
  trigger = "Country",
): Promise<void> {
  await page.getByRole("button", { name: trigger }).click();
  await page.getByPlaceholder("Search country...").fill(name);
  await page
    .getByRole("option", { name: new RegExp(`^${name}\\s*${alpha2}$`) })
    .click();
  await expect(page.getByRole("button", { name })).toBeVisible();
}

/**
 * Fills every field of the real signup form. The submit button stays disabled
 * until the form is both dirty and valid, and the form validates on blur, so
 * the last field is tabbed out of before the caller submits.
 */
export async function fillSignupForm(
  page: Page,
  details: SignupDetails,
): Promise<void> {
  await page.getByLabel("Full name").fill(details.name);
  await page.getByLabel("Email").fill(details.email);
  await page.getByLabel("Password").fill(DEFAULT_ADMIN_PASSWORD);

  await selectCountry(page, details.country ?? SIGNUP_COUNTRY);
  await page.getByPlaceholder("City").fill("Amsterdam");
  await page.getByPlaceholder("Postal code").fill("1011AB");
  await page.getByPlaceholder("Address line 1").fill("Dam 1");

  await page.getByLabel("Business name").fill(details.organizationName);

  if (details.taxId) {
    await page.getByLabel("VAT ID").fill(details.taxId);
  }

  await page.keyboard.press("Tab");
}
