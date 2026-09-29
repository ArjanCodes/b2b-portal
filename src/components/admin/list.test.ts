import { describe, expect, test } from "vitest";
import {
  listHref,
  newestFirst,
  parseStatus,
  statusArgument,
  statusHref,
} from "@/components/admin/list";

const OPTIONS = [
  { value: "open", label: "Open" },
  { value: "paid", label: "Paid" },
  { value: "all", label: "All" },
] as const;

describe("listHref", () => {
  test("returns the bare path without filters", () => {
    expect(listHref("/admin/quotes", {})).toBe("/admin/quotes");
  });

  test("adds status and organization", () => {
    expect(
      listHref("/admin/quotes", { status: "paid", organization: "org_1" }),
    ).toBe("/admin/quotes?status=paid&organization=org_1");
  });
});

describe("statusHref", () => {
  test("drops the status param for the default status", () => {
    expect(
      statusHref({
        pathname: "/admin/quotes",
        status: "open",
        defaultStatus: "open",
      }),
    ).toBe("/admin/quotes");
  });

  test("keeps the organization while switching status", () => {
    expect(
      statusHref({
        pathname: "/admin/quotes",
        status: "all",
        defaultStatus: "open",
        organization: "org_1",
      }),
    ).toBe("/admin/quotes?status=all&organization=org_1");
  });
});

describe("parseStatus", () => {
  test("accepts a known status", () => {
    expect(parseStatus(OPTIONS, "paid", "open")).toBe("paid");
  });

  test("falls back for a missing or unknown status", () => {
    expect(parseStatus(OPTIONS, undefined, "open")).toBe("open");
    expect(parseStatus(OPTIONS, "bogus", "open")).toBe("open");
    expect(parseStatus(OPTIONS, ["paid"], "open")).toBe("open");
  });
});

describe("statusArgument", () => {
  test("maps all to no Stripe status", () => {
    expect(statusArgument("all")).toBeUndefined();
    expect(statusArgument("open")).toBe("open");
  });
});

describe("newestFirst", () => {
  test("sorts by creation time descending without mutating", () => {
    const items = [
      { id: "a", createdAt: 1 },
      { id: "b", createdAt: 3 },
      { id: "c", createdAt: 2 },
    ];

    expect(newestFirst(items).map((item) => item.id)).toEqual(["b", "c", "a"]);
    expect(items.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });
});
