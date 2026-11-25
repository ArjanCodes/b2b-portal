import type { Page } from "@playwright/test";
import { disconnectTestDb, seedQuoteScenario } from "../helpers";
import { expect, test } from "../helpers/fixtures";

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 375, height: 667 };
const SHOTS = process.env.SCROLL_SHOTS_DIR;

async function sidewaysScroll(page: Page) {
  return page.evaluate(() => {
    const offenders: string[] = [];
    if (document.documentElement.scrollWidth > window.innerWidth) {
      offenders.push(
        `page ${document.documentElement.scrollWidth} > ${window.innerWidth}`,
      );
    }
    for (const el of document.querySelectorAll("*")) {
      const style = getComputedStyle(el);
      const scrolls = ["auto", "scroll"].includes(style.overflowX);
      if (scrolls && el.scrollWidth > el.clientWidth + 1) {
        offenders.push(
          `${el.tagName}.${el.className} ${el.scrollWidth} > ${el.clientWidth}`,
        );
      }
    }
    const wide = [...document.querySelectorAll("body *")]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.right > window.innerWidth + 1)
      .slice(0, 4)
      .map(
        ({ el, r }) =>
          `${el.tagName}.${String(el.className).slice(0, 80)} right=${Math.round(r.right)}`,
      );
    return [...offenders, ...wide];
  });
}

test.afterAll(disconnectTestDb);

test("admin pages do not scroll sideways at desktop and mobile size", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  await context.addCookies([scenario.admin.sessionCookie]);

  const pages = [
    ["home", "/admin"],
    ["organizations", "/admin/organizations"],
    ["invoices", "/admin/invoices"],
    ["quotes", "/admin/quotes"],
    ["courses", "/admin/courses"],
  ] as const;

  for (const [name, viewport] of [
    ["desktop", DESKTOP],
    ["mobile", MOBILE],
  ] as const) {
    await page.setViewportSize(viewport);
    for (const [label, path] of pages) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      if (SHOTS) {
        await page.screenshot({
          path: `${SHOTS}/${label}-${name}.png`,
          fullPage: true,
        });
      }
      expect
        .soft(await sidewaysScroll(page), `${label} at ${name}`)
        .toEqual([]);
    }
  }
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
