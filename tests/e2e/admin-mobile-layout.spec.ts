import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import {
  disconnectTestDb,
  prisma,
  seedPendingOrganization,
  seedQuoteScenario,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 375, height: 667 };
const SHOTS = process.env.SCROLL_SHOTS_DIR;

async function sidewaysOverflow(page: Page) {
  return page.evaluate(() => {
    const offenders: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > window.innerWidth) {
      offenders.push(`page ${root.scrollWidth} > ${window.innerWidth}`);
    }
    const describe = (el: Element) =>
      `${el.tagName}.${String(el.className).slice(0, 60)}`;
    const clips = (el: Element) => getComputedStyle(el).overflowX !== "visible";
    const clippingAncestor = (el: Element) => {
      const position = getComputedStyle(el).position;
      if (position === "fixed") {
        return null;
      }
      let current =
        position === "absolute"
          ? (el as HTMLElement).offsetParent
          : el.parentElement;
      while (current && current !== document.body) {
        if (clips(current)) {
          return current;
        }
        current = current.parentElement;
      }
      return null;
    };
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        continue;
      }
      const ancestor = clippingAncestor(el);
      const bounds = ancestor
        ? ancestor.getBoundingClientRect()
        : { left: 0, right: window.innerWidth };
      if (r.right > bounds.right + 1 || r.left < bounds.left - 1) {
        offenders.push(
          `${describe(el)} [${Math.round(r.left)}, ${Math.round(r.right)}] outside ${
            ancestor ? describe(ancestor) : "viewport"
          } [${Math.round(bounds.left)}, ${Math.round(bounds.right)}]`,
        );
      }
    }
    return offenders.slice(0, 8);
  });
}

async function seedPopulatedAdmin(fake: FakeServices) {
  const scenario = await seedQuoteScenario(fake);
  const { customerId, priceId, organization } = scenario;
  const id = randomUUID().slice(0, 8);
  const pending = await seedPendingOrganization({
    name: `Pending Layout Labs ${id}`,
  });
  fake.stripe.seedInvoice(customerId, [{ priceId, quantity: 12 }]);
  fake.stripe.seedQuote({
    customerId,
    status: "open",
    lines: [{ priceId, quantity: 25 }],
  });
  await prisma.event.create({
    data: {
      type: "organization_approved",
      organizationId: organization.organization.id,
      payload: {
        type: "organization_approved",
        organizationName: organization.organization.name,
      },
    },
  });
  return { ...scenario, pending };
}

const section = (page: Page, title: string) =>
  page.locator("section").filter({
    has: page.getByRole("heading", {
      name: new RegExp(`^${title} \\(\\d+\\)$`),
    }),
  });

test.afterAll(disconnectTestDb);

test("admin pages with rows do not scroll or clip sideways at desktop and mobile size", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedPopulatedAdmin(fake);
  const organizationName = scenario.organization.organization.name;
  await context.addCookies([scenario.admin.sessionCookie]);

  const pages = [
    ["home", "/admin", "Inbox"],
    ["organizations", "/admin/organizations", "Organizations"],
    ["invoices", "/admin/invoices", "Invoices"],
    ["quotes", "/admin/quotes", "Quotes"],
    ["courses", "/admin/courses", "Courses"],
  ] as const;

  for (const [name, viewport] of [
    ["desktop", DESKTOP],
    ["mobile", MOBILE],
  ] as const) {
    await page.setViewportSize(viewport);
    for (const [label, path, heading] of pages) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveURL(path);
      await expect(
        page.getByRole("heading", { level: 1, name: heading }),
      ).toBeVisible();
      if (SHOTS) {
        await page.screenshot({
          path: `${SHOTS}/${label}-${name}.png`,
          fullPage: true,
        });
        if (name === "mobile") {
          await page.setViewportSize({ width: MOBILE.width, height: 1800 });
          await page.screenshot({ path: `${SHOTS}/${label}-mobile-tall.png` });
          await page.setViewportSize(MOBILE);
        }
      }
      expect
        .soft(await sidewaysOverflow(page), `${label} at ${name}`)
        .toEqual([]);
    }
  }

  await page.goto("/admin");
  await expect(
    section(page, "Awaiting review").getByText(
      scenario.pending.organization.name,
    ),
  ).toBeVisible();
  const inboxInvoice = section(page, "Draft invoices").getByRole("listitem");
  await expect(inboxInvoice).toContainText("€6,000.00");
  await expect(
    inboxInvoice.getByRole("link", { name: "Open in Stripe" }),
  ).toBeVisible();
  const inboxQuote = section(page, "Open quotes").getByRole("listitem");
  await expect(inboxQuote).toContainText(organizationName);
  await expect(
    inboxQuote.getByRole("button", { name: "Cancel" }),
  ).toBeVisible();
  await expect(
    inboxQuote.getByRole("link", { name: "Open in Stripe" }),
  ).toBeVisible();
  await expect(
    section(page, "Recent activity").getByRole("listitem").first(),
  ).toContainText("Organization approved");

  await page.goto("/admin/invoices");
  const invoice = section(page, "Draft invoices")
    .getByRole("listitem")
    .filter({ hasText: organizationName });
  await expect(invoice).toContainText("€6,000.00");
  await expect(
    invoice.getByRole("link", { name: "Open in Stripe" }),
  ).toBeVisible();

  await page.goto("/admin/quotes");
  const quote = section(page, "Open quotes")
    .getByRole("listitem")
    .filter({ hasText: organizationName });
  await expect(quote).toBeVisible();
  for (const name of ["Accept", "Cancel"]) {
    await expect(quote.getByRole("button", { name })).toBeVisible();
  }
  await expect(
    quote.getByRole("link", { name: "Open in Stripe" }),
  ).toBeVisible();
});

test("the mobile menu links to every admin sidebar link", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  await context.addCookies([scenario.admin.sessionCookie]);

  await page.setViewportSize(DESKTOP);
  await page.goto(scenario.adminPagePath);
  const sidebar = page.locator("div.hidden.md\\:block nav a");
  await expect(sidebar.first()).toBeVisible();
  const sidebarHrefs = await sidebar.evaluateAll((links) =>
    links.map((a) => a.getAttribute("href")),
  );
  expect(sidebarHrefs.length).toBeGreaterThan(8);

  await page.setViewportSize(MOBILE);
  await page.getByRole("button", { name: "Toggle navigation menu" }).click();
  const menu = page.getByRole("dialog");
  await expect(menu.getByRole("link", { name: "Inbox" })).toBeVisible();
  const menuHrefs = await menu
    .getByRole("link")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href")));

  for (const href of sidebarHrefs) {
    expect(menuHrefs).toContain(href);
  }
});

test("the mobile menu marks one link active on organization pages", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  await context.addCookies([scenario.admin.sessionCookie]);
  await page.setViewportSize(MOBILE);

  for (const [path, active] of [
    [`${scenario.adminPagePath}/quotes`, "Quotes"],
    [scenario.adminPagePath, "Overview"],
    ["/admin/organizations", "Organizations"],
  ] as const) {
    await page.goto(path);
    await page.getByRole("button", { name: "Toggle navigation menu" }).click();
    const current = page.getByRole("dialog").locator('a[aria-current="page"]');
    await expect(current, path).toHaveCount(1);
    await expect(current, path).toHaveText(active);
    await page.keyboard.press("Escape");
  }
});

test("the mobile menu closes on Escape and on the logo, and returns focus", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  await context.addCookies([scenario.admin.sessionCookie]);
  await page.setViewportSize(MOBILE);
  await page.goto("/admin/organizations");

  const trigger = page.getByRole("button", { name: "Toggle navigation menu" });
  const menu = page.getByRole("dialog");

  await trigger.click();
  await expect(menu).toBeVisible();
  expect(await menu.getAttribute("aria-describedby")).toBeNull();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await menu.getByRole("link", { name: "ArjanCodes" }).click();
  await expect(page).toHaveURL("/admin");
  await expect(menu).toBeHidden();
});
