import { describe, expect, test } from "vitest";
import { buildInbox, type PendingOrganization } from "@/features/inbox/core";

const NOW = new Date("2026-09-24T12:00:00Z");
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const pending = (
  overrides: Partial<PendingOrganization> & { id: string },
): PendingOrganization => ({
  name: `Organization ${overrides.id}`,
  adminEmail: `admin-${overrides.id}@example.test`,
  country: "NL",
  createdAt: NOW,
  ...overrides,
});

const ago = (milliseconds: number) => new Date(NOW.getTime() - milliseconds);

describe("buildInbox", () => {
  test.each([
    [
      "oldest first",
      [
        pending({ id: "b", createdAt: ago(1 * DAY) }),
        pending({ id: "a", createdAt: ago(5 * DAY) }),
        pending({ id: "c", createdAt: ago(1 * HOUR) }),
      ],
      ["a", "b", "c"],
    ],
    [
      "unknown signup dates last",
      [
        pending({ id: "unknown", createdAt: null }),
        pending({ id: "old", createdAt: ago(2 * DAY) }),
        pending({ id: "new", createdAt: ago(1 * MINUTE) }),
      ],
      ["old", "new", "unknown"],
    ],
    ["nothing pending", [], []],
  ])("orders %s", (_, pendingOrganizations, expectedIds) => {
    const inbox = buildInbox({ pendingOrganizations, now: NOW });

    expect(inbox.awaitingReview.map((row) => row.id)).toEqual(expectedIds);
  });

  test.each([
    [3 * DAY - MINUTE, false],
    [3 * DAY, false],
    [3 * DAY + MINUTE, true],
    [10 * DAY, true],
  ])("an organization waiting %i ms is stale: %s", (elapsed, isStale) => {
    const inbox = buildInbox({
      pendingOrganizations: [pending({ id: "a", createdAt: ago(elapsed) })],
      now: NOW,
    });

    expect(inbox.awaitingReview[0].isStale).toBe(isStale);
  });

  test("an organization without a signup date is never stale", () => {
    const inbox = buildInbox({
      pendingOrganizations: [pending({ id: "a", createdAt: null })],
      now: NOW,
    });

    expect(inbox.awaitingReview[0]).toMatchObject({
      age: "unknown",
      isStale: false,
    });
  });

  test.each([
    [30 * 1000, "this minute"],
    [5 * MINUTE, "5 minutes ago"],
    [3 * HOUR, "3 hours ago"],
    [1 * DAY + HOUR, "yesterday"],
    [2 * DAY, "2 days ago"],
    [9 * DAY, "last week"],
    [15 * DAY, "2 weeks ago"],
  ])("labels an age of %i ms as %s", (elapsed, age) => {
    const inbox = buildInbox({
      pendingOrganizations: [pending({ id: "a", createdAt: ago(elapsed) })],
      now: NOW,
    });

    expect(inbox.awaitingReview[0].age).toBe(age);
  });

  test.each([
    ["NL", "Netherlands"],
    ["de", "Germany"],
    ["Netherlands", "Netherlands"],
  ])("shows country %s as %s", (country, expected) => {
    const inbox = buildInbox({
      pendingOrganizations: [pending({ id: "a", country })],
      now: NOW,
    });

    expect(inbox.awaitingReview[0].country).toBe(expected);
  });

  test.each([
    [0, []],
    [1, [pending({ id: "a" })]],
    [3, [pending({ id: "a" }), pending({ id: "b" }), pending({ id: "c" })]],
  ])("counts %i open items", (total, pendingOrganizations) => {
    expect(buildInbox({ pendingOrganizations, now: NOW }).total).toBe(total);
  });

  test("links each row to its organization page", () => {
    const inbox = buildInbox({
      pendingOrganizations: [pending({ id: "abc123" })],
      now: NOW,
    });

    expect(inbox.awaitingReview[0].href).toBe("/admin/organizations/abc123");
  });
});
