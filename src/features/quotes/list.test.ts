import { describe, expect, test } from "vitest";
import { parseStatus } from "@/components/admin/list";
import { QUOTE_STATUS_OPTIONS } from "@/features/quotes/list";

describe("QUOTE_STATUS_OPTIONS", () => {
  test("offers open first and all last", () => {
    expect(QUOTE_STATUS_OPTIONS.map((option) => option.value)).toEqual([
      "open",
      "accepted",
      "canceled",
      "draft",
      "all",
    ]);
  });

  test("parses a search param into a quote status", () => {
    expect(parseStatus(QUOTE_STATUS_OPTIONS, "accepted", "open")).toBe(
      "accepted",
    );
    expect(parseStatus(QUOTE_STATUS_OPTIONS, "paid", "open")).toBe("open");
  });
});
