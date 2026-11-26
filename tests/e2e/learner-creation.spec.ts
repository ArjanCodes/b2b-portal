/**
 * Getting learners into an organization.
 *
 * There are two entry points on the learners page: the inline form for one
 * learner, and a CSV upload for a cohort. The upload is all-or-nothing, so the
 * interesting claim is what a malformed row does to the rows around it.
 */

import {
  disconnectTestDb,
  prisma,
  seedOrganization,
  signIn,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("creates a single learner and a cohort from a CSV, rejecting a malformed row", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  await page.goto("/dashboard/learners");

  const singleEmail = uniqueEmail();
  await page.getByPlaceholder("Full name").fill("Solo Learner");
  await page.getByPlaceholder("Email address").fill(singleEmail);
  await page.getByRole("button", { name: "Add learner", exact: true }).click();

  await expect(
    page.getByText("Learner(s) created successfully."),
  ).toBeVisible();

  const cohort = [
    { name: "Cohort One", email: uniqueEmail() },
    { name: "Cohort Two", email: uniqueEmail() },
  ];
  const cohortCsv = [
    "name,email,courseIds",
    ...cohort.map((learner) => `${learner.name},${learner.email},`),
  ].join("\n");

  await page.locator("#learner-step7").setInputFiles({
    name: "cohort.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(cohortCsv),
  });
  await page.getByRole("button", { name: "Add learners" }).click();

  await expect(page.getByText("Learners created successfully")).toBeVisible();

  await page.reload();
  await expect(
    page.getByText(singleEmail).filter({ visible: true }),
  ).toBeVisible();
  for (const learner of cohort) {
    await expect(
      page.getByText(learner.email).filter({ visible: true }),
    ).toBeVisible();
  }

  // A row with fewer fields than the header is rejected by the parser, so the
  // whole upload is refused and nothing is written.
  const malformedEmail = uniqueEmail();
  const malformedCsv = [
    "name,email,courseIds",
    `Valid Row,${uniqueEmail()},`,
    `Malformed Row,${malformedEmail}`,
  ].join("\n");

  await page.locator("#learner-step7").setInputFiles({
    name: "malformed.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(malformedCsv),
  });
  await page.getByRole("button", { name: "Add learners" }).click();

  await expect(
    page.getByText("Something went wrong while executing the operation."),
  ).toBeVisible();

  const created = await prisma.learner.count({
    where: { organizationId: organization.organization.id },
  });
  expect(created).toBe(1 + cohort.length);
  expect(
    await prisma.learner.findFirst({ where: { email: malformedEmail } }),
  ).toBeNull();
});
