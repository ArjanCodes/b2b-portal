import { describe, expect, test } from "vitest";
import {
  DEFAULT_PAGE_SIZE,
  listHref,
  newestFirst,
  paginate,
  parsePage,
  parsePageSize,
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

  test("adds the page size only when it differs from the default", () => {
    expect(listHref("/admin/quotes", { pageSize: DEFAULT_PAGE_SIZE })).toBe(
      "/admin/quotes",
    );
    expect(
      listHref("/admin/quotes", { status: "paid", page: 2, pageSize: 50 }),
    ).toBe("/admin/quotes?status=paid&page=2&pageSize=50");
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

  test("keeps the page size while switching status", () => {
    expect(
      statusHref({
        pathname: "/admin/quotes",
        status: "open",
        defaultStatus: "open",
        pageSize: 10,
      }),
    ).toBe("/admin/quotes?pageSize=10");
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

describe("parsePageSize", () => {
  test("accepts a known page size", () => {
    expect(parsePageSize("10")).toBe(10);
    expect(parsePageSize("50")).toBe(50);
  });

  test("falls back to the default for missing, unknown or malformed input", () => {
    expect(parsePageSize(undefined)).toBe(DEFAULT_PAGE_SIZE);
    expect(parsePageSize("30")).toBe(DEFAULT_PAGE_SIZE);
    expect(parsePageSize("bogus")).toBe(DEFAULT_PAGE_SIZE);
    expect(parsePageSize("10.0")).toBe(DEFAULT_PAGE_SIZE);
    expect(parsePageSize(["10"])).toBe(DEFAULT_PAGE_SIZE);
  });
});

describe("paginate", () => {
  const range = (count: number) => Array.from({ length: count }, (_, i) => i);

  test("returns a single empty page for an empty list", () => {
    expect(paginate([], 1, DEFAULT_PAGE_SIZE)).toEqual({
      items: [],
      page: 1,
      pageCount: 1,
      start: 0,
      end: 0,
      total: 0,
    });
  });

  test("splits an exact multiple into full pages", () => {
    const result = paginate(range(DEFAULT_PAGE_SIZE * 2), 2, DEFAULT_PAGE_SIZE);

    expect(result.pageCount).toBe(2);
    expect(result.items).toHaveLength(DEFAULT_PAGE_SIZE);
    expect(result.start).toBe(DEFAULT_PAGE_SIZE + 1);
    expect(result.end).toBe(DEFAULT_PAGE_SIZE * 2);
    expect(result.total).toBe(DEFAULT_PAGE_SIZE * 2);
  });

  test("clamps an overflow page to the last page", () => {
    const result = paginate(range(DEFAULT_PAGE_SIZE + 5), 9, DEFAULT_PAGE_SIZE);

    expect(result.page).toBe(2);
    expect(result.items).toEqual([
      DEFAULT_PAGE_SIZE,
      DEFAULT_PAGE_SIZE + 1,
      DEFAULT_PAGE_SIZE + 2,
      DEFAULT_PAGE_SIZE + 3,
      DEFAULT_PAGE_SIZE + 4,
    ]);
    expect(result.start).toBe(DEFAULT_PAGE_SIZE + 1);
    expect(result.end).toBe(DEFAULT_PAGE_SIZE + 5);
  });

  test("slices with a custom page size", () => {
    const result = paginate(range(23), 3, 10);

    expect(result.pageCount).toBe(3);
    expect(result.page).toBe(3);
    expect(result.items).toEqual([20, 21, 22]);
    expect(result.start).toBe(21);
    expect(result.end).toBe(23);
  });
});
