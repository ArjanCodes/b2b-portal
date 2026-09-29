import { describe, expect, test, vi } from "vitest";
import { collectPages } from "@/lib/integrations/stripe-pagination";

const items = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `item_${index}` }));

const pagesOf = (all: { id: string }[], size: number) =>
  vi.fn(async (startingAfter: string | undefined) => {
    const start = startingAfter
      ? all.findIndex((item) => item.id === startingAfter) + 1
      : 0;

    return {
      data: all.slice(start, start + size),
      has_more: start + size < all.length,
    };
  });

describe("collectPages", () => {
  test("reads a single page when Stripe has no more", async () => {
    const fetchPage = pagesOf(items(3), 10);

    expect(await collectPages(fetchPage)).toEqual(items(3));
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(undefined);
  });

  test("walks pages with the last id as the cursor", async () => {
    const fetchPage = pagesOf(items(5), 2);

    expect(await collectPages(fetchPage)).toEqual(items(5));
    expect(fetchPage.mock.calls).toEqual([[undefined], ["item_1"], ["item_3"]]);
  });

  test("stops at the cap", async () => {
    const fetchPage = pagesOf(items(10), 3);

    expect(await collectPages(fetchPage, 4)).toEqual(items(4));
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  test("stops on an empty page even if Stripe claims more", async () => {
    const fetchPage = vi.fn(async () => ({ data: [], has_more: true }));

    expect(await collectPages(fetchPage)).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
