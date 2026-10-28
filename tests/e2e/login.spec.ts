import { expect, test } from "../helpers/fixtures";
import { seedOrganization } from "../helpers/organizations";
import { seedSysAdmin } from "../helpers/sysadmin";

test.describe("login", () => {
  test("renders the login form", async ({ page }) => {
    await page.goto("/auth/login");

    await expect(
      page.getByRole("heading", { name: "Login", level: 1 }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Login" })).toBeVisible();
  });

  test("shows the generic error for wrong credentials", async ({ page }) => {
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Login" }).click();

    // The action never says which half was wrong, on purpose.
    await expect(page.getByText("Incorrect email or password")).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login$/);
  });

  test("sends a sys admin to the admin dashboard", async ({ page }) => {
    const { admin, password } = await seedSysAdmin();
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveURL(/\/admin$/);
  });

  test("sends an organization admin to the dashboard", async ({ page }) => {
    const { admin, password } = await seedOrganization();
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("sends a user without 2FA away from the code page", async ({ page }) => {
    const { admin, password } = await seedOrganization();
    await page.goto("/auth/login");

    await page.getByLabel("Email").fill(admin.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/auth/login/2fa");

    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
