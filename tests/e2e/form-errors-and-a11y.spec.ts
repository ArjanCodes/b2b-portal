import {
  disconnectTestDb,
  findUnnamedControls,
  prisma,
  seedCourse,
  seedLearner,
  seedQuoteScenario,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const SHOTS = process.env.EVIDENCE_SHOTS_DIR;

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

test("the learners page without learners names every control", async ({
  context,
  fake,
  page,
}) => {
  const { organization } = await seedQuoteScenario(fake);
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  await context.addCookies([organization.sessionCookie]);

  await page.goto("/dashboard/learners");
  await page.waitForLoadState("networkidle");

  expect(await findUnnamedControls(page)).toEqual([]);
});

test("an organization waiting for approval sees a disabled purchase button, not a faded link", async ({
  context,
  fake,
  page,
}) => {
  const { organization } = await seedQuoteScenario(fake);
  await prisma.organization.update({
    where: { id: organization.organization.id },
    data: { status: "PENDING" },
  });
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  await context.addCookies([organization.sessionCookie]);

  await page.goto("/dashboard/courses");

  await expect(
    page.getByRole("button", { name: /Purchase (more )?seats/ }).first(),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: /Purchase (more )?seats/ }),
  ).toHaveCount(0);
});

test("the 2FA setup dialog labels the setup URL and underlines its link", async ({
  context,
  fake,
  page,
}) => {
  const { organization } = await seedQuoteScenario(fake);
  await context.addCookies([organization.sessionCookie]);

  await page.goto("/dashboard/profile/2fa");
  const dialog = page.getByRole("dialog", {
    name: "Two Factor Authentication Set Up",
  });

  await expect(dialog.getByLabel(/Copy the URL below/i)).toHaveAttribute(
    "readonly",
    "",
  );
  await expect(
    dialog.getByRole("link", { name: "Google Authenticator" }),
  ).toHaveCSS("text-decoration-line", "underline");
  expect(await findUnnamedControls(page)).toEqual([]);
});

test("the pages before sign-in have one main landmark and headings that go down one level at a time", async ({
  page,
}) => {
  for (const path of [
    "/auth/login",
    "/auth/signup",
    "/auth/reset-password",
    "/auth/accept-invitation",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("main"), path).toHaveCount(1);
    const levels = await page
      .locator("h1, h2, h3, h4, h5, h6")
      .evaluateAll((headings) => headings.map((h) => Number(h.tagName[1])));
    const jumps = levels.filter(
      (level, i) => i > 0 && level > levels[i - 1] + 1,
    );
    expect(jumps, path).toEqual([]);
  }
  await expect(page.getByRole("img", { name: "Image" })).toHaveCount(0);
});
