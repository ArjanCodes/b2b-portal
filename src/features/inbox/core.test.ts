import { describe, expect, test } from "vitest";
import type { InvoiceView } from "@/features/billing/core";
import { buildInbox, type PendingOrganization } from "@/features/inbox/core";
import type { QuoteView } from "@/features/quotes/core";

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

const secondsAgo = (milliseconds: number) =>
  Math.floor(ago(milliseconds).getTime() / 1000);

const draft = (
  overrides: Partial<InvoiceView> & { id: string },
): InvoiceView => ({
  number: "",
  status: "draft",
  amountTotal: 125_000,
  amountDue: 125_000,
  currency: "eur",
  dueDate: null,
  createdAt: secondsAgo(0),
  lineSummary: "3 × Pro Course",
  firstLineDescription: "Pro Course",
  reference: null,
  customerId: "cus_acme",
  hostedInvoiceUrl: null,
  invoicePdf: null,
  ...overrides,
});

const quote = (overrides: Partial<QuoteView> & { id: string }): QuoteView => ({
  number: `QT-${overrides.id}`,
  statusLabel: "Open",
  amountTotal: 150_000,
  currency: "eur",
  expiresAt: secondsAgo(-30 * DAY),
  createdAt: secondsAgo(0),
  lineSummary: "3 × Pro Course",
  courseName: "Pro Course",
  seats: 3,
  customerId: "cus_acme",
  hasPdf: true,
  ...overrides,
});

const ACME = { id: "org_acme", name: "Acme" };

const build = (input: Partial<Parameters<typeof buildInbox>[0]>) =>
  buildInbox({
    pendingOrganizations: [],
    draftInvoices: [],
    openQuotes: [],
    organizationsByCustomerId: new Map([["cus_acme", ACME]]),
    now: NOW,
    ...input,
  });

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
    const inbox = build({ pendingOrganizations });

    expect(inbox.awaitingReview.map((row) => row.id)).toEqual(expectedIds);
  });

  test.each([
    [3 * DAY - MINUTE, false],
    [3 * DAY, false],
    [3 * DAY + MINUTE, true],
    [10 * DAY, true],
  ])("an organization waiting %i ms is stale: %s", (elapsed, isStale) => {
    const inbox = build({
      pendingOrganizations: [pending({ id: "a", createdAt: ago(elapsed) })],
    });

    expect(inbox.awaitingReview[0].isStale).toBe(isStale);
  });

  test("an organization without a signup date is never stale", () => {
    const inbox = build({
      pendingOrganizations: [pending({ id: "a", createdAt: null })],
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
    const inbox = build({
      pendingOrganizations: [pending({ id: "a", createdAt: ago(elapsed) })],
    });

    expect(inbox.awaitingReview[0].age).toBe(age);
  });

  test.each([
    ["NL", "Netherlands"],
    ["de", "Germany"],
    ["Netherlands", "Netherlands"],
  ])("shows country %s as %s", (country, expected) => {
    const inbox = build({
      pendingOrganizations: [pending({ id: "a", country })],
    });

    expect(inbox.awaitingReview[0].country).toBe(expected);
  });

  test.each([
    [0, []],
    [1, [pending({ id: "a" })]],
    [3, [pending({ id: "a" }), pending({ id: "b" }), pending({ id: "c" })]],
  ])("counts %i open items", (total, pendingOrganizations) => {
    expect(build({ pendingOrganizations }).total).toBe(total);
  });

  test("links each row to its organization page", () => {
    const inbox = build({ pendingOrganizations: [pending({ id: "abc123" })] });

    expect(inbox.awaitingReview[0].href).toBe("/admin/organizations/abc123");
  });
});

describe("buildInbox draft invoices", () => {
  test.each([
    [
      "oldest first",
      [
        draft({ id: "in_b", createdAt: secondsAgo(1 * DAY) }),
        draft({ id: "in_a", createdAt: secondsAgo(9 * DAY) }),
        draft({ id: "in_c", createdAt: secondsAgo(1 * HOUR) }),
      ],
      ["in_a", "in_b", "in_c"],
    ],
    ["no drafts", [], []],
  ])("orders %s", (_, draftInvoices, expectedIds) => {
    const inbox = build({ draftInvoices });

    expect(inbox.draftInvoices.map((row) => row.id)).toEqual(expectedIds);
  });

  test("groups each draft with its organization", () => {
    const inbox = build({
      draftInvoices: [draft({ id: "in_1", createdAt: secondsAgo(2 * DAY) })],
    });

    expect(inbox.draftInvoices).toEqual([
      {
        id: "in_1",
        organizationId: "org_acme",
        organizationName: "Acme",
        amountTotal: 125_000,
        currency: "eur",
        lineSummary: "3 × Pro Course",
        age: "2 days ago",
        isStale: false,
        href: "/admin/organizations/org_acme",
      },
    ]);
  });

  test.each([
    [7 * DAY - MINUTE, false],
    [7 * DAY, false],
    [7 * DAY + MINUTE, true],
    [30 * DAY, true],
  ])("a draft waiting %i ms is stale: %s", (elapsed, isStale) => {
    const inbox = build({
      draftInvoices: [draft({ id: "in_1", createdAt: secondsAgo(elapsed) })],
    });

    expect(inbox.draftInvoices[0].isStale).toBe(isStale);
  });

  test.each([
    ["an unknown customer", draft({ id: "in_orphan", customerId: "cus_x" })],
    ["no customer", draft({ id: "in_orphan", customerId: null })],
  ])("drops a draft with %s", (_, orphan) => {
    const inbox = build({
      draftInvoices: [orphan, draft({ id: "in_1" })],
    });

    expect(inbox.draftInvoices.map((row) => row.id)).toEqual(["in_1"]);
    expect(inbox.orphanInvoiceIds).toEqual(["in_orphan"]);
    expect(inbox.total).toBe(1);
  });

  test.each([
    [0, [], []],
    [2, [], [draft({ id: "in_1" }), draft({ id: "in_2" })]],
    [3, [pending({ id: "a" })], [draft({ id: "in_1" }), draft({ id: "in_2" })]],
    [
      1,
      [pending({ id: "a" })],
      [draft({ id: "in_orphan", customerId: "cus_x" })],
    ],
  ])("counts %i open items across both groups", (total, pendingOrganizations, draftInvoices) => {
    expect(build({ pendingOrganizations, draftInvoices }).total).toBe(total);
  });
});

describe("buildInbox open quotes", () => {
  test.each([
    [
      "oldest first",
      [
        quote({ id: "qt_b", createdAt: secondsAgo(1 * DAY) }),
        quote({ id: "qt_a", createdAt: secondsAgo(9 * DAY) }),
        quote({ id: "qt_c", createdAt: secondsAgo(1 * HOUR) }),
      ],
      ["qt_a", "qt_b", "qt_c"],
    ],
    [
      "without expired, accepted or canceled quotes",
      [
        quote({ id: "qt_open" }),
        quote({ id: "qt_expired", statusLabel: "Expired" }),
        quote({ id: "qt_accepted", statusLabel: "Accepted" }),
        quote({ id: "qt_canceled", statusLabel: "Canceled" }),
      ],
      ["qt_open"],
    ],
    ["no quotes", [], []],
  ])("lists %s", (_, openQuotes, expectedIds) => {
    const inbox = build({ openQuotes });

    expect(inbox.openQuotes.map((row) => row.id)).toEqual(expectedIds);
    expect(inbox.orphanQuoteIds).toEqual([]);
  });

  test("groups each quote with its organization", () => {
    const expiresAt = secondsAgo(-20 * DAY);
    const inbox = build({
      openQuotes: [
        quote({ id: "qt_1", createdAt: secondsAgo(2 * DAY), expiresAt }),
      ],
    });

    expect(inbox.openQuotes).toEqual([
      {
        id: "qt_1",
        number: "QT-qt_1",
        organizationId: "org_acme",
        organizationName: "Acme",
        amountTotal: 150_000,
        currency: "eur",
        lineSummary: "3 × Pro Course",
        expiresAt,
        age: "2 days ago",
        isStale: false,
        href: "/admin/organizations/org_acme",
      },
    ]);
  });

  test.each([
    [7 * DAY - MINUTE, false],
    [7 * DAY, false],
    [7 * DAY + MINUTE, true],
    [30 * DAY, true],
  ])("a quote waiting %i ms is stale: %s", (elapsed, isStale) => {
    const inbox = build({
      openQuotes: [quote({ id: "qt_1", createdAt: secondsAgo(elapsed) })],
    });

    expect(inbox.openQuotes[0].isStale).toBe(isStale);
  });

  test.each([
    ["an unknown customer", quote({ id: "qt_orphan", customerId: "cus_x" })],
    ["no customer", quote({ id: "qt_orphan", customerId: null })],
  ])("drops a quote with %s", (_, orphan) => {
    const inbox = build({ openQuotes: [orphan, quote({ id: "qt_1" })] });

    expect(inbox.openQuotes.map((row) => row.id)).toEqual(["qt_1"]);
    expect(inbox.orphanQuoteIds).toEqual(["qt_orphan"]);
    expect(inbox.total).toBe(1);
  });

  test.each([
    [0, [], [], []],
    [1, [], [], [quote({ id: "qt_1" })]],
    [
      3,
      [pending({ id: "a" })],
      [draft({ id: "in_1" })],
      [quote({ id: "qt_1" })],
    ],
    [
      2,
      [pending({ id: "a" })],
      [draft({ id: "in_1" })],
      [
        quote({ id: "qt_expired", statusLabel: "Expired" }),
        quote({ id: "qt_orphan", customerId: "cus_x" }),
      ],
    ],
  ])("counts %i open items across all three groups", (total, pendingOrganizations, draftInvoices, openQuotes) => {
    expect(
      build({ pendingOrganizations, draftInvoices, openQuotes }).total,
    ).toBe(total);
  });
});
