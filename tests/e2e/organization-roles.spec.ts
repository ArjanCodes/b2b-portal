import type { Page } from "@playwright/test";
import {
  disconnectTestDb,
  mintStripeCustomerId,
  prisma,
  seedOrganization,
  TEST_STRIPE_ADDRESS,
  uniqueEmail,
} from "../helpers";
import { signIn } from "../helpers/dashboard";
import { expect, test } from "../helpers/fixtures";
import { seedUser } from "../helpers/users";

test.afterAll(disconnectTestDb);

async function assertNoHorizontalOverflow(page: Page) {
  const offenders = await page.evaluate(() => {
    const issues: string[] = [];
    if (
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth
    ) {
      issues.push(
        `documentElement: ${document.documentElement.scrollWidth} > ${document.documentElement.clientWidth}`,
      );
    }
    for (const el of document.querySelectorAll("*")) {
      const style = window.getComputedStyle(el);
      if (
        (style.overflowX === "auto" || style.overflowX === "scroll") &&
        el.scrollWidth > el.clientWidth + 1
      ) {
        issues.push(
          `${el.tagName}.${el.className}: ${el.scrollWidth} > ${el.clientWidth}`,
        );
      }
    }
    return issues;
  });
  expect(offenders).toEqual([]);
}

test("hides and disables admin-only controls for a user-role member while keeping data readable", async ({
  browser,
  fake,
}) => {
  const stripeCustomerId = mintStripeCustomerId();
  const org = await seedOrganization({
    stripeCustomerId,
    currency: "eur",
    name: "Acme Learning",
  });

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: org.organization.name,
    email: org.organization.billingEmail,
    address: { ...TEST_STRIPE_ADDRESS, country: "NL" },
  });

  const member = await seedUser({
    organizationId: org.organization.id,
    role: "USER",
    name: "Mark Member",
    email: uniqueEmail(),
  });

  await prisma.invitation.create({
    data: {
      name: "Pending Invitee",
      email: uniqueEmail(),
      role: "USER",
      organizationId: org.organization.id,
      code: `inv-${Date.now()}`,
      status: "PENDING",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const viewports = [
    { width: 1440, height: 900 },
    { width: 375, height: 667 },
  ] as const;

  for (const viewport of viewports) {
    const memberContext = await browser.newContext({ viewport });
    await memberContext.addCookies([member.sessionCookie]);
    const page = await memberContext.newPage();

    await page.goto("/dashboard/organization");
    await expect(page.getByLabel("Organization name")).toHaveValue(
      "Acme Learning",
    );
    await expect(page.getByLabel("Organization name")).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Save changes" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "API Credentials" }),
    ).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    await page.goto("/dashboard/organization/billing");
    await expect(
      page.getByRole("combobox", { name: "Billing currency" }),
    ).toBeDisabled();
    await expect(page.getByLabel("Business name")).toHaveValue("Acme Learning");
    await expect(page.getByLabel("Business name")).toBeDisabled();
    await expect(page.getByLabel("Billing email")).toBeDisabled();
    await expect(page.getByPlaceholder("Tax ID")).toBeDisabled();
    await expect(page.getByLabel("Address Line 1")).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Save changes" }),
    ).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    await page.goto("/dashboard/organization/members");
    await expect(page.getByText("Mark Member")).toBeVisible();
    await expect(page.getByText("Pending Invitee")).toBeVisible();
    await expect(page.getByRole("link", { name: "Add member" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Resend invitation" }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Uninvite" })).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    const addResponse = page.waitForResponse((response) =>
      response.url().includes("/dashboard/organization/members/add"),
    );
    await page.evaluate(() => {
      const nextWindow = window as unknown as {
        next: { router: { push: (href: string) => void } };
      };
      nextWindow.next.router.push("/dashboard/organization/members/add");
    });
    await addResponse;
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/dashboard\/organization\/members$/);
    await expect(
      page.getByRole("heading", { name: "Add a member" }),
    ).toHaveCount(0);

    await memberContext.close();
  }

  for (const viewport of viewports) {
    const adminContext = await browser.newContext({ viewport });
    await signIn(adminContext, org);
    const adminPage = await adminContext.newPage();

    await adminPage.goto("/dashboard/organization");
    await expect(adminPage.getByLabel("Organization name")).toBeEnabled();
    await expect(
      adminPage.getByRole("button", { name: "Save changes" }),
    ).toBeVisible();
    await expect(
      adminPage.getByRole("heading", { name: "API Credentials" }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(adminPage);

    await adminPage.goto("/dashboard/organization/billing");
    await expect(
      adminPage.getByRole("combobox", { name: "Billing currency" }),
    ).toBeEnabled();
    await expect(adminPage.getByLabel("Business name")).toBeEnabled();
    await expect(
      adminPage.getByRole("button", { name: "Save changes" }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(adminPage);

    await adminPage.goto("/dashboard/organization/members");
    await expect(
      adminPage.getByRole("link", { name: "Add member" }),
    ).toBeVisible();
    await expect(
      adminPage.getByRole("button", { name: "Resend invitation" }).first(),
    ).toBeVisible();
    await expect(
      adminPage.getByRole("button", { name: "Uninvite" }).first(),
    ).toBeVisible();
    await assertNoHorizontalOverflow(adminPage);

    await adminContext.close();
  }
});
