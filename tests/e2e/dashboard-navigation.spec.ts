import { disconnectTestDb, seedOrganization } from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("the mobile menu links to every page the desktop sidebar links to", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();
  await context.addCookies([organization.sessionCookie]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  const sidebarLinks = page.locator('div.border-r a[href^="/dashboard"]');
  await expect(sidebarLinks.first()).toBeVisible();
  const sidebarHrefs = [
    ...new Set(
      await sidebarLinks.evaluateAll((links) =>
        links.map((link) => link.getAttribute("href") ?? ""),
      ),
    ),
  ];
  expect(sidebarHrefs).toContain("/dashboard/organization/billing-history");

  await page.setViewportSize({ width: 375, height: 667 });
  await page.getByRole("button", { name: "Toggle navigation menu" }).click();
  const menu = page.getByRole("dialog");
  await expect(menu).toBeVisible();
  const menuHrefs = await menu
    .locator('a[href^="/dashboard"]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? ""),
    );

  expect(menuHrefs).toEqual(expect.arrayContaining(sidebarHrefs));

  const scrollsSideways = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(scrollsSideways).toBe(false);
});
