import type { Page } from "@playwright/test";
import { disconnectTestDb, seedOrganization } from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const hrefsOf = (page: Page, scope: ReturnType<Page["getByRole"]>) =>
  scope
    .locator('a[href^="/dashboard"]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? ""),
    );

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Toggle navigation menu" }).click();
  const menu = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(menu).toBeVisible();

  return menu;
}

test("the mobile menu links to every page the desktop sidebar links to", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();
  await context.addCookies([organization.sessionCookie]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  const sidebar = page.getByRole("complementary", { name: "Sidebar" });
  await expect(sidebar.getByRole("link").first()).toBeVisible();
  const sidebarHrefs = [...new Set(await hrefsOf(page, sidebar))];
  expect(sidebarHrefs).toContain("/dashboard/organization/billing-history");

  await page.setViewportSize({ width: 375, height: 667 });
  const menu = await openMenu(page);

  expect(await hrefsOf(page, menu)).toEqual(
    expect.arrayContaining(sidebarHrefs),
  );
});

for (const viewport of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
]) {
  test(`every mobile menu link is reachable at ${viewport.width}x${viewport.height} without sideways scroll`, async ({
    context,
    page,
  }) => {
    const organization = await seedOrganization();
    await context.addCookies([organization.sessionCookie]);
    await page.setViewportSize(viewport);
    await page.goto("/dashboard");

    const menu = await openMenu(page);
    const sidewaysScrollers = await menu.evaluate((dialog) =>
      [dialog, ...dialog.querySelectorAll("*")]
        .filter((element) => element.scrollWidth > element.clientWidth)
        .filter(
          (element) =>
            element === dialog ||
            ["auto", "scroll"].includes(getComputedStyle(element).overflowX),
        )
        .map((element) => element.outerHTML.slice(0, 80)),
    );
    expect(sidewaysScrollers).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
    ).toBe(false);

    const lastLink = menu.getByRole("link").last();
    await lastLink.scrollIntoViewIfNeeded();
    await expect(lastLink).toBeInViewport({ ratio: 1 });
  });
}
