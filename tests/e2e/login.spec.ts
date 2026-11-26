import { randomBytes } from "node:crypto";
import { decodeHex, encodeHexLowerCase } from "@oslojs/encoding";
import { generateTOTP } from "@oslojs/otp";
import { TWO_FACTOR_REQUIRED_MESSAGE } from "@/lib/auth/policy";
import { expect, test } from "../helpers/fixtures";
import { seedOrganization } from "../helpers/organizations";
import {
  callServerAction,
  findServerActionId,
} from "../helpers/server-actions";
import { seedSysAdmin } from "../helpers/sysadmin";

test.describe("login", () => {
  test("renders the login form", async ({ page }) => {
    await page.goto("/auth/login");

    await expect(
      page.getByRole("heading", { name: "Sign in", level: 1 }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("shows the generic error for wrong credentials", async ({ page }) => {
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // The action never says which half was wrong, on purpose.
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Incorrect email or password",
    );
    await expect(page).toHaveURL(/\/auth\/login$/);
  });

  test("sends a sys admin to the admin dashboard", async ({ page }) => {
    const { admin, password } = await seedSysAdmin();
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/admin$/);
  });

  test("sends an organization admin to the dashboard", async ({ page }) => {
    const { admin, password } = await seedOrganization();
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test.describe("never leaves the site for a next path that collapses to another host", () => {
    for (const next of ["/.//evil.example", "/dashboard/..//evil.example"]) {
      test(next, async ({ page, request }) => {
        const { admin, password } = await seedOrganization();
        const actionId = await findServerActionId(
          request,
          "/auth/login",
          "",
          "loginAction",
        );

        const response = await callServerAction(request, {
          pagePath: "/auth/login",
          actionId,
          cookieHeader: "",
          input: { email: admin.email, password, next },
        });

        expect(response.headers()["x-action-redirect"]).toMatch(
          /^\/dashboard(;|$)/,
        );

        await page.goto(`/auth/login?next=${encodeURIComponent(next)}`);
        await page.getByLabel("Email").fill(admin.email);
        await page.getByLabel("Password").fill(password);
        await page.getByRole("button", { name: "Sign in" }).click();

        await expect(page).toHaveURL(/\/dashboard$/);
      });
    }
  });

  test("sends a user without 2FA away from the code page", async ({ page }) => {
    const { admin, password } = await seedOrganization();
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/auth/login/2fa");

    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("requires the 2FA code before a session can reach the dashboard or API", async ({
    page,
  }) => {
    const twoFactorSecret = encodeHexLowerCase(randomBytes(20));
    const { admin, password } = await seedOrganization({
      twoFactorEnabled: true,
      twoFactorSecret,
    });

    await page.goto("/auth/login");
    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/auth\/login\/2fa$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/auth\/login\/2fa$/);

    await page.goto("/dashboard/learners");
    await expect(page).toHaveURL(/\/auth\/login\/2fa$/);

    const pendingApiResponse = await page.request.get("/api/v0/learners");
    expect(pendingApiResponse.status()).toBe(401);
    expect(await pendingApiResponse.json()).toEqual({
      message: TWO_FACTOR_REQUIRED_MESSAGE,
    });

    const totpCode = generateTOTP(decodeHex(twoFactorSecret), 30, 6);
    await page.getByRole("textbox").fill(totpCode);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("link", { name: "Learners" })).toBeVisible();

    const verifiedApiResponse = await page.request.get("/api/v0/learners");
    expect(verifiedApiResponse.status()).toBe(200);
  });

  test("logs out from the 2FA page before the code is entered", async ({
    page,
  }) => {
    const { admin, password } = await seedOrganization({
      twoFactorEnabled: true,
      twoFactorSecret: encodeHexLowerCase(randomBytes(20)),
    });

    await page.goto("/auth/login");
    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/auth\/login\/2fa$/);

    await page.getByRole("button", { name: "Back to sign in" }).click();
    await expect(page).toHaveURL(/\/auth\/login$/);

    await page.goto("/auth/login/2fa");
    await expect(page).toHaveURL(/\/auth\/login$/);
  });
});
