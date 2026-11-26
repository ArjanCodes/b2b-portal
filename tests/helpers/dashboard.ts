/**
 * Browser drivers for the admin dashboard.
 *
 * These are the click paths several specs share: getting a seeded admin signed
 * in, assigning a seat and undoing the assignment, and inviting a member. They stay thin on
 * purpose. Every one of them ends where the spec's own assertions begin, so what
 * a test claims is visible in the test.
 */

import { type BrowserContext, expect, type Page } from "@playwright/test";
import { prisma } from "./db";
import type { SeededOrganization } from "./organizations";

/**
 * Signs the seeded admin into the browser context.
 *
 * A freshly seeded admin has never seen the onboarding tours, and the dashboard
 * greets them with a full-screen tour overlay that swallows every click. Specs
 * that are about something other than onboarding opt the admin out of them.
 */
export async function signIn(
  context: BrowserContext,
  organization: SeededOrganization,
): Promise<void> {
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { isOnboardingEnabled: false },
  });
  await context.addCookies([organization.sessionCookie]);
}

/** Assigns a seat through the learner detail page. */
export async function assignSeatViaUi(
  page: Page,
  learnerId: string,
  courseName: string,
): Promise<void> {
  await page.goto(`/dashboard/learners/${learnerId}`);
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: courseName }).click();
  await page.getByRole("button", { name: "Assign seat", exact: true }).click();
}

/** Undoes a seat assignment from the course seats page and confirms the dialog. */
export async function unassignSeatViaUi(
  page: Page,
  learnerEmail: string,
): Promise<void> {
  await page
    .getByRole("row", { name: learnerEmail })
    .getByRole("button", { name: "Undo", exact: true })
    .click();
  await page.getByRole("button", { name: "Undo assignment" }).click();
}

/** Fills and submits the add-member modal, reached the way an admin reaches it. */
export async function inviteThroughModal(
  page: Page,
  member: { name: string; email: string },
): Promise<void> {
  await page.goto("/dashboard/organization/members");
  await page.getByRole("link", { name: "Add member" }).click();

  await expect(
    page.getByRole("heading", { name: "Add a member" }),
  ).toBeVisible();

  const dialog = page.getByRole("dialog");

  await dialog.getByLabel("Name").fill(member.name);
  await dialog.getByLabel("Email").fill(member.email);
  await dialog.getByRole("button", { name: "Invite member" }).click();
}
