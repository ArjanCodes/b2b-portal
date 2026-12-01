// Mail scanners open every link, so the Accept and Decline links only open the
// portal and must never decide the quote by themselves.

import type { Page } from "@playwright/test";
import { formatUnixDate } from "@/lib/helpers/date";
import type { FakeServices } from "../fakes/fake-services";
import { SCALEWAY_ROUTES, STRIPE_ROUTES } from "../fakes/routes";
import type { RecordedEmail } from "../fakes/scaleway-fake";
import { disconnectTestDb, seedQuoteScenario } from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const MAIN_ADDRESS = "business@arjancodes.com";

async function createQuoteAsSysAdmin(
  page: Page,
  fake: FakeServices,
  scenario: Awaited<ReturnType<typeof seedQuoteScenario>>,
) {
  const { admin, adminPagePath, course, customerId } = scenario;

  await page.context().addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);
  await page.getByRole("button", { name: "New quote" }).click();
  await page.getByRole("combobox", { name: "Course" }).click();
  await page.getByRole("option", { name: course.name }).click();
  await page.getByLabel("Seats").fill("10");
  await page.getByRole("button", { name: "Create quote" }).click();

  await expect(
    page.getByRole("listitem").filter({ hasText: "€4,250.00" }),
  ).toBeVisible();
  await page.context().clearCookies();

  const [quote] = fake.stripe.listQuotes(customerId);
  if (!quote?.number) {
    throw new Error("The sysadmin quote was not created");
  }

  return { quoteId: quote.id, number: quote.number, quote };
}

function buttonPath(mail: RecordedEmail, label: string): string {
  const match = mail.html.match(
    new RegExp(`<a href="([^"]+)"(?:(?!<a\\b)[\\s\\S])*?${label}`),
  );
  if (!match) {
    throw new Error(`No "${label}" link in the email`);
  }

  const url = new URL(match[1].replaceAll("&amp;", "&"));
  return `${url.pathname}${url.search}`;
}

function visibleText(mail: RecordedEmail): string {
  return mail.html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

test("the quote email shows the quote and links its buttons through login", async ({
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);

  const { quoteId, number, quote } = await createQuoteAsSysAdmin(
    page,
    fake,
    scenario,
  );

  const mails = fake.scaleway.emails();
  expect(mails.map((mail) => mail.to)).toEqual([
    [scenario.organization.admin.email],
  ]);

  for (const mail of mails) {
    expect(mail.from.email).toBe(MAIN_ADDRESS);
    expect(mail.subject).toBe(`Quote ${number} is ready for you to review`);
    const text = visibleText(mail);
    expect(text).toContain(`Quote ${number}`);
    expect(text).toContain(`Course ${scenario.course.name}`);
    expect(text).toContain("Seats 10");
    expect(text).toContain("Total €4,250.00");
    expect(text).toContain(`Valid until ${formatUnixDate(quote.expires_at)}`);
  }

  const sent = fake.requests(SCALEWAY_ROUTES.sendEmail);
  expect(sent).toHaveLength(1);
  for (const request of sent) {
    expect(request.json).not.toHaveProperty("attachments");
  }

  expect(buttonPath(mails[0], "Accept quote")).toBe(
    `/auth/login?next=${encodeURIComponent(`/dashboard/organization/quotes?accept=${quoteId}`)}`,
  );
  expect(buttonPath(mails[0], "Decline quote")).toBe(
    `/auth/login?next=${encodeURIComponent(`/dashboard/organization/quotes?decline=${quoteId}`)}`,
  );
});

test("the email buttons open the matching confirmation and change nothing by themselves", async ({
  fake,
  page,
  request,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const { quoteId, number } = await createQuoteAsSysAdmin(page, fake, scenario);
  const [mail] = fake.scaleway.emails();
  const acceptPath = buttonPath(mail, "Accept quote");
  const declinePath = buttonPath(mail, "Decline quote");

  // A mail scanner follows both links without a session.
  for (const path of [acceptPath, declinePath]) {
    expect((await request.get(path)).ok()).toBe(true);
  }

  await page.context().addCookies([scenario.organization.sessionCookie]);

  await page.goto(acceptPath);
  await expect(page).toHaveURL(
    `/dashboard/organization/quotes?accept=${quoteId}`,
  );
  await expect(page.getByRole("alertdialog")).toContainText(
    `Accept quote ${number}`,
  );

  await page.goto(declinePath);
  await expect(page).toHaveURL(
    `/dashboard/organization/quotes?decline=${quoteId}`,
  );
  await expect(page.getByRole("alertdialog")).toContainText(
    `Decline quote ${number}`,
  );

  expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
  expect(fake.requestCount(STRIPE_ROUTES.acceptQuote)).toBe(0);
  expect(fake.requestCount(STRIPE_ROUTES.cancelQuote)).toBe(0);
});

test("a logged-out admin who clicks a button lands on the confirmation after login", async ({
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const { quoteId, number } = await createQuoteAsSysAdmin(page, fake, scenario);
  const [mail] = fake.scaleway.emails();

  await page.goto(buttonPath(mail, "Decline quote"));
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.getByLabel("Email").fill(scenario.organization.admin.email);
  await page.getByLabel("Password").fill(scenario.organization.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(
    `/dashboard/organization/quotes?decline=${quoteId}`,
  );
  await expect(page.getByRole("alertdialog")).toContainText(
    `Decline quote ${number}`,
  );
  expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
});
