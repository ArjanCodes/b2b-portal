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
): Promise<void> {
  const trigger = page.getByLabel("Country");
  await trigger.click();
  await page.getByPlaceholder("Search country...").fill(name);
  await page
    .getByRole("option", { name: new RegExp(`^${name}\\s*${alpha2}$`) })
    .click();
  await expect(trigger).toContainText(name);
}

/**
 * Fills every field of the real signup form using its visible labels.
 */
export async function fillSignupForm(
  page: Page,
  details: SignupDetails,
): Promise<void> {
  await page.getByLabel("Full name").fill(details.name);
  await page.getByLabel("Email").fill(details.email);
  await page.getByLabel("Password").fill(DEFAULT_ADMIN_PASSWORD);

  await selectCountry(page, details.country ?? SIGNUP_COUNTRY);
  await page.getByLabel("City").fill("Amsterdam");
  await page.getByLabel("Postal code").fill("1011AB");
  await page.getByLabel("Address line 1").fill("Dam 1");

  await page.getByLabel("Business name").fill(details.organizationName);

  if (details.taxId) {
    await page.getByLabel("VAT ID").fill(details.taxId);
  }

  await page.keyboard.press("Tab");
}
