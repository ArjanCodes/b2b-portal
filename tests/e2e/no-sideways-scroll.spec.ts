import type { Page } from "@playwright/test";
import {
  disconnectTestDb,
  prisma,
  seedOrganization,
  seedQuoteScenario,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { issuePasswordResetToken } from "../helpers/secrets";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 375, height: 667 },
];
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

async function expectNoSidewaysScroll(page: Page, path: string, label: string) {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    if (SHOTS) {
      await page.screenshot({
        path: `${SHOTS}/${label}-${vp.name}.png`,
        fullPage: true,
      });
    }
    expect(await sidewaysScroll(page), `${label} at ${vp.name}`).toEqual([]);
  }
}

test.afterAll(disconnectTestDb);

test("the order page does not scroll sideways while the course image fails", async ({
  context,
  fake,
  page,
}) => {
  const { organization, course } = await seedQuoteScenario(fake);
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });
  await context.addCookies([organization.sessionCookie]);
  await page.route(/\/_next\/image/, (route) =>
    route.fulfill({ status: 404, body: "" }),
  );

  await expectNoSidewaysScroll(
    page,
    `/dashboard/courses/${course.id}/order`,
    "order",
  );
});

test("the auth pages do not scroll sideways", async ({ page }) => {
  const { admin } = await seedOrganization();
  const { token } = await issuePasswordResetToken(admin.id);

  await expectNoSidewaysScroll(page, "/auth/login", "login");
  await expectNoSidewaysScroll(page, "/auth/reset-password", "reset-password");
  await expectNoSidewaysScroll(
    page,
    `/auth/reset-password/${token}`,
    "reset-password-token",
  );
  await expectNoSidewaysScroll(
    page,
    "/auth/reset-password/invalid",
    "reset-password-invalid",
  );
  await expectNoSidewaysScroll(
    page,
    "/auth/activate-account/any-token",
    "activate-account",
  );
});

test("the email verification page does not scroll sideways", async ({
  context,
  page,
}) => {
  const unverified = await seedOrganization({ emailVerified: false });
  await context.addCookies([unverified.sessionCookie]);

  await expectNoSidewaysScroll(
    page,
    "/auth/email-verification",
    "email-verification",
  );
});
