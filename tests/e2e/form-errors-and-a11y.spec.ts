import type { Page } from "@playwright/test";
import {
  disconnectTestDb,
  prisma,
  seedCourse,
  seedLearner,
  seedQuoteScenario,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const SHOTS = process.env.EVIDENCE_SHOTS_DIR;

async function findUnnamedControls(page: Page) {
  return page.evaluate(() => {
    const issues: string[] = [];
    const selector =
      'a[href], button, input:not([type="hidden"]), select, textarea, [role="switch"], [role="combobox"]';

    const accessibleName = (el: Element): string => {
      const ariaLabel = el.getAttribute("aria-label")?.trim();
      if (ariaLabel) return ariaLabel;

      const labelledBy = el.getAttribute("aria-labelledby")?.trim();
      if (labelledBy) {
        const text = labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
          .join(" ")
          .trim();
        if (text) return text;
      }

      if (el.id) {
        const label = document.querySelector(
          `label[for="${CSS.escape(el.id)}"]`,
        );
        const labelText = label?.textContent?.trim();
        if (labelText) return labelText;
      }

      const closestLabel = el.closest("label");
      if (closestLabel?.textContent?.trim()) {
        return closestLabel.textContent.trim();
      }

      const text = el.textContent?.trim();
      if (text) return text;

      const img = el.querySelector("img[alt]");
      if (img?.getAttribute("alt")?.trim()) {
        return img.getAttribute("alt")?.trim() ?? "";
      }

      const placeholder = el.getAttribute("placeholder")?.trim();
      if (placeholder) return placeholder;

      const title = el.getAttribute("title")?.trim();
      if (title) return title;

      return "";
    };

    for (const el of document.querySelectorAll(selector)) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      const name = accessibleName(el);
      if (!name) {
        issues.push(
          `${el.tagName} (${el.getAttribute("role") ?? el.getAttribute("type") ?? "default"}) class="${String(el.className).slice(0, 50)}"`,
        );
      }
    }

    return issues;
  });
}

test("signup shows inline errors on submit, labels every field, and states the password rule", async ({
  page,
}) => {
  await page.goto("/auth/signup");

  for (const label of [
    "Full name",
    "Email",
    "Password",
    "Country",
    "State (optional)",
    "City",
    "Postal code",
    "Address line 1",
    "Address line 2 (optional)",
    "Business name",
    "VAT ID",
  ]) {
    await expect(page.getByLabel(label)).toBeVisible();
  }

  await expect(page.getByText("At least 6 characters.")).toBeVisible();
  await expect(page.getByLabel("VAT ID")).toHaveAttribute(
    "placeholder",
    /^e\.g\./,
  );

  const form = page.locator("form");
  await expect(form).toHaveAttribute("novalidate", "");
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page.getByText("This field is required").first()).toBeVisible();
  if (SHOTS) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
      path: `${SHOTS}/signup-desktop.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 375, height: 667 });
    await page.screenshot({
      path: `${SHOTS}/signup-mobile.png`,
      fullPage: true,
    });
  }
});

test("auth pages use Sign in consistently and link back to sign in", async ({
  page,
}) => {
  for (const path of [
    "/auth/signup",
    "/auth/reset-password",
    "/auth/reset-password/bad-token",
    "/auth/activate-account/bad-token",
    "/auth/accept-invitation",
  ]) {
    await page.goto(path);
    const backLink = page.getByRole("link", { name: /sign in/i });
    await expect(backLink, path).toBeVisible();
    await expect(backLink, path).toHaveAttribute("href", "/auth/login");
    await expect(
      page.getByRole("button", { name: "Submit", exact: true }),
      path,
    ).toHaveCount(0);
  }

  await page.goto("/auth/accept-invitation");
  await expect(page.getByText(/invitation code/i).first()).toBeVisible();
  await expect(page.getByText(/one-time password|OTP/i)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Accept invitation" }),
  ).toBeVisible();
});

test("add-learner and assign-seat forms validate inline without native bubbles", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const organizationId = scenario.organization.organization.id;
  await prisma.user.update({
    where: { id: scenario.organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  const { course } = await seedCourse({ organizationId, seats: 2 });

  await context.addCookies([scenario.organization.sessionCookie]);

  await page.goto("/dashboard/learners");
  await expect(page.locator("main form").first()).toHaveAttribute(
    "novalidate",
    "",
  );
  await page.getByRole("button", { name: "Add learner", exact: true }).click();
  await expect(
    page.getByText("Please provide a valid email address"),
  ).toBeVisible();
  if (SHOTS) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
      path: `${SHOTS}/learners-inline-error-desktop.png`,
    });
    await page.setViewportSize({ width: 375, height: 667 });
    await page.screenshot({
      path: `${SHOTS}/learners-inline-error-mobile.png`,
    });
    await page.setViewportSize({ width: 1280, height: 720 });
  }

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await expect(page.locator("main form").first()).toHaveAttribute(
    "novalidate",
    "",
  );
  await page.getByRole("button", { name: "Assign seat", exact: true }).click();
  await expect(
    page.getByText("Please provide a valid email address"),
  ).toBeVisible();
});

test("members table hides Actions when all rows are active, and learner rows open with keyboard", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const organizationId = scenario.organization.organization.id;
  await prisma.user.update({
    where: { id: scenario.organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  const learner = await seedLearner({
    organizationId,
    name: "Ada Keyboard",
    email: uniqueEmail(),
  });

  await context.addCookies([scenario.organization.sessionCookie]);

  await page.goto("/dashboard/organization/members");
  await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(
    0,
  );

  await page.goto("/dashboard/learners");
  const learnerLink = page.getByRole("link", { name: /Ada Keyboard/i });
  await expect(learnerLink).toBeVisible();
  await learnerLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/learners/${learner.id}$`),
  );
});

test("interactive controls in the customer dashboard have accessible names", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const organizationId = scenario.organization.organization.id;
  await prisma.user.update({
    where: { id: scenario.organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  const { course } = await seedCourse({
    organizationId,
    seats: 2,
    prices: [{ amount: 25_000, currency: "eur" }],
  });

  await context.addCookies([scenario.organization.sessionCookie]);

  for (const path of [
    "/dashboard",
    "/dashboard/courses",
    `/dashboard/courses/${course.id}/seats`,
    `/dashboard/courses/${course.id}/order`,
    "/dashboard/learners",
    "/dashboard/profile",
    "/dashboard/organization",
    "/dashboard/organization/billing",
    "/dashboard/organization/members",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect.soft(await findUnnamedControls(page), path).toEqual([]);
    await expect
      .soft(page.getByRole("button", { name: "Submit", exact: true }), path)
      .toHaveCount(0);
  }

  await page.goto(`/dashboard/courses/${course.id}/order`);
  await expect(
    page.getByRole("button", { name: "Decrease seats" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Increase seats" }),
  ).toBeVisible();

  await page.goto("/dashboard/profile");
  await expect(page.getByRole("link", { name: "Change email" })).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Enable onboarding" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Toggle Organization menu" }),
  ).toBeVisible();

  if (SHOTS) {
    await context.clearCookies();
    await page.goto("/auth/login");
    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("form").getByRole("alert")).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: `${SHOTS}/login-error-desktop.png` });
    await page.setViewportSize({ width: 375, height: 667 });
    await page.screenshot({ path: `${SHOTS}/login-error-mobile.png` });
  }
});
