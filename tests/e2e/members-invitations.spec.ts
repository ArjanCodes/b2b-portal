import type { Browser } from "@playwright/test";
import {
  daysAgo,
  disconnectTestDb,
  inviteThroughModal,
  prisma,
  readInvitationCode,
  seedOrganization,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * The members and invitations journey, plus the unhappy paths where an invitee
 * can get locked out.
 *
 * The invitation code is never intercepted from a mail: the mail integration
 * swallows send errors by design, so the database is the source of truth for
 * emailed secrets and `readInvitationCode` reads it back.
 *
 * Every rejection is asserted twice: the message the user actually sees, and
 * the rows that did (not) change. The duplicate-invitation guard in particular
 * only exists in `createAndSendInvitation` (the schema has no uniqueness on
 * `(email, organizationId)` for invitations), so the assertion on the row count
 * is what pins it.
 */

test.afterAll(disconnectTestDb);

/** Password every invitee sets on the acceptance form. */
const INVITEE_PASSWORD = "Invitee-Passw0rd!";

/**
 * Opens the acceptance link in a brand new browser context (no session, no
 * shared storage) and submits the form. The caller closes the returned context.
 */
async function acceptInvitation(
  browser: Browser,
  params: { email: string; code: string },
) {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(
    `/auth/accept-invitation?email=${encodeURIComponent(params.email)}&code=${params.code}`,
  );

  // The link prefills both fields; the invitee only chooses a password.
  await expect(page.getByLabel("Invitation code")).toHaveValue(params.code);
  await page.getByLabel("Password", { exact: true }).fill(INVITEE_PASSWORD);
  await page.getByLabel("Confirm password").fill(INVITEE_PASSWORD);
  await page.getByRole("button", { name: "Accept invitation" }).click();

  return { context, page };
}

test("an invited colleague accepts and joins the organization", async ({
  browser,
  context,
  page,
}) => {
  const organization = await seedOrganization();
  const inviteeEmail = uniqueEmail();

  await context.addCookies([organization.sessionCookie]);

  await inviteThroughModal(page, {
    name: "Jane Colleague",
    email: inviteeEmail,
  });

  await expect(page.getByText("Member invited successfully")).toBeVisible();

  const code = await readInvitationCode({
    email: inviteeEmail,
    organizationId: organization.organization.id,
  });

  const invitee = await acceptInvitation(browser, {
    email: inviteeEmail,
    code,
  });

  // Acceptance signs the new member straight in.
  await expect(invitee.page).toHaveURL(/\/dashboard$/);
  await expect(
    invitee.page.getByRole("link", { name: "Learners" }),
  ).toBeVisible();

  const member = await prisma.user.findFirst({
    where: { email: inviteeEmail },
  });
  expect(member?.organizationId).toBe(organization.organization.id);
  expect(member?.emailVerified).toBe(true);

  // The invitation is consumed, not merely marked.
  await expect(
    prisma.invitation.count({ where: { email: inviteeEmail } }),
  ).resolves.toBe(0);

  // The new member reaches the organization's own pages, not just `/dashboard`.
  await invitee.page.goto("/dashboard/organization/members");
  await expect(invitee.page).toHaveURL(/\/dashboard\/organization\/members$/);
  await expect(
    invitee.page.getByRole("heading", { name: "Organization members" }),
  ).toBeVisible();

  await invitee.context.close();

  // And the admin now sees them as an active member.
  await page.goto("/dashboard/organization/members");
  const row = page.getByRole("row").filter({ hasText: inviteeEmail });
  await expect(row).toBeVisible();
  await expect(row.getByText("active", { exact: true })).toBeVisible();
});

test("a second invitation for a pending invitee is rejected", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();
  const inviteeEmail = uniqueEmail();

  await context.addCookies([organization.sessionCookie]);

  await inviteThroughModal(page, { name: "First Invite", email: inviteeEmail });
  await expect(page.getByText("Member invited successfully")).toBeVisible();

  const code = await readInvitationCode({
    email: inviteeEmail,
    organizationId: organization.organization.id,
  });

  await inviteThroughModal(page, {
    name: "Second Invite",
    email: inviteeEmail,
  });

  await expect(page.getByText("Invitation already exists")).toBeVisible();

  // Nothing was written: still exactly one invitation, still the first code.
  const invitations = await prisma.invitation.findMany({
    where: {
      email: inviteeEmail,
      organizationId: organization.organization.id,
    },
  });
  expect(invitations).toHaveLength(1);
  expect(invitations[0]?.code).toBe(code);
  expect(invitations[0]?.name).toBe("First Invite");
});

test("inviting an email that already belongs to a user is rejected", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();

  await context.addCookies([organization.sessionCookie]);

  await inviteThroughModal(page, {
    name: "Already A User",
    email: organization.admin.email,
  });

  await expect(
    page.getByText("A user with this email already exists."),
  ).toBeVisible();

  await expect(
    prisma.invitation.count({ where: { email: organization.admin.email } }),
  ).resolves.toBe(0);
  await expect(
    prisma.user.count({ where: { email: organization.admin.email } }),
  ).resolves.toBe(1);
});

test("an expired invitation code creates no user", async ({
  browser,
  context,
  page,
}) => {
  const organization = await seedOrganization();
  const inviteeEmail = uniqueEmail();

  await context.addCookies([organization.sessionCookie]);

  await inviteThroughModal(page, { name: "Late Invitee", email: inviteeEmail });
  await expect(page.getByText("Member invited successfully")).toBeVisible();

  const code = await readInvitationCode({
    email: inviteeEmail,
    organizationId: organization.organization.id,
  });

  // Invitations live for seven days; push this one's expiry into the past.
  await prisma.invitation.update({
    where: { code },
    data: { expiresAt: daysAgo(1) },
  });

  const invitee = await acceptInvitation(browser, {
    email: inviteeEmail,
    code,
  });

  await expect(invitee.page.getByText("Invitation has expired")).toBeVisible();
  await expect(invitee.page).toHaveURL(/\/auth\/accept-invitation/);

  await expect(
    prisma.user.count({ where: { email: inviteeEmail } }),
  ).resolves.toBe(0);

  // The stale invitation is left exactly as it was.
  const invitation = await prisma.invitation.findUnique({ where: { code } });
  expect(invitation?.status).toBe("PENDING");

  await invitee.context.close();
});

test("a consumed invitation code cannot be replayed", async ({
  browser,
  context,
  page,
}) => {
  const organization = await seedOrganization();
  const inviteeEmail = uniqueEmail();

  await context.addCookies([organization.sessionCookie]);

  await inviteThroughModal(page, { name: "One Shot", email: inviteeEmail });
  await expect(page.getByText("Member invited successfully")).toBeVisible();

  const code = await readInvitationCode({
    email: inviteeEmail,
    organizationId: organization.organization.id,
  });

  const first = await acceptInvitation(browser, { email: inviteeEmail, code });
  await expect(first.page).toHaveURL(/\/dashboard$/);
  await first.context.close();

  // Acceptance creates the user before deleting the invitation, so a replay has
  // to fail on the missing invitation rather than on the duplicate user.
  const replay = await acceptInvitation(browser, { email: inviteeEmail, code });

  await expect(replay.page.getByText("Invalid invitation code")).toBeVisible();
  await expect(replay.page).toHaveURL(/\/auth\/accept-invitation/);

  await expect(
    prisma.user.count({ where: { email: inviteeEmail } }),
  ).resolves.toBe(1);
  await expect(
    prisma.invitation.count({ where: { email: inviteeEmail } }),
  ).resolves.toBe(0);

  await replay.context.close();
});

test("resending and uninviting a pending invitation show their toasts", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();
  const inviteeEmail = uniqueEmail();

  await context.addCookies([organization.sessionCookie]);

  await inviteThroughModal(page, {
    name: "Pending Invitee",
    email: inviteeEmail,
  });
  await expect(page.getByText("Member invited successfully")).toBeVisible();

  await page.goto("/dashboard/organization/members");
  const row = page.getByRole("row").filter({ hasText: inviteeEmail });

  await row.getByRole("button", { name: "Resend invitation" }).click();
  await expect(page.getByText("Invitation resent successfully")).toBeVisible();

  await row.getByRole("button", { name: "Uninvite" }).click();
  await expect(page.getByText("Invitation deleted successfully")).toBeVisible();
  await expect(row).toHaveCount(0);
});
