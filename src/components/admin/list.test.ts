import { describe, expect, test } from "vitest";
import {
  listHref,
  newestFirst,
  PAGE_SIZE,
  paginate,
  parsePage,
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

  test("adds the page only past the first page", () => {
    expect(listHref("/admin/quotes", { page: 1 })).toBe("/admin/quotes");
    expect(listHref("/admin/quotes", { status: "paid", page: 3 })).toBe(
      "/admin/quotes?status=paid&page=3",
    );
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

describe("parsePage", () => {
  test("parses a positive page", () => {
    expect(parsePage("3")).toBe(3);
  });

  test("falls back to the first page for missing or invalid input", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("bogus")).toBe(1);
    expect(parsePage(["2"])).toBe(1);
  });

  test("clamps to the first page", () => {
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-4")).toBe(1);
  });
});

describe("paginate", () => {
  const range = (count: number) => Array.from({ length: count }, (_, i) => i);

  test("returns a single empty page for an empty list", () => {
    expect(paginate([], 1)).toEqual({
      items: [],
      page: 1,
      pageCount: 1,
      start: 0,
      end: 0,
      total: 0,
    });
  });

  test("splits an exact multiple into full pages", () => {
    const result = paginate(range(PAGE_SIZE * 2), 2);

    expect(result.pageCount).toBe(2);
    expect(result.items).toHaveLength(PAGE_SIZE);
    expect(result.start).toBe(PAGE_SIZE + 1);
    expect(result.end).toBe(PAGE_SIZE * 2);
    expect(result.total).toBe(PAGE_SIZE * 2);
  });

  test("clamps an overflow page to the last page", () => {
    const result = paginate(range(PAGE_SIZE + 5), 9);

    expect(result.page).toBe(2);
    expect(result.items).toEqual([
      PAGE_SIZE,
      PAGE_SIZE + 1,
      PAGE_SIZE + 2,
      PAGE_SIZE + 3,
      PAGE_SIZE + 4,
    ]);
    expect(result.start).toBe(PAGE_SIZE + 1);
    expect(result.end).toBe(PAGE_SIZE + 5);
  });
});
