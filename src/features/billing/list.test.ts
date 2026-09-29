import { describe, expect, test } from "vitest";
import { parseStatus } from "@/components/admin/list";
import { INVOICE_STATUS_OPTIONS } from "@/features/billing/list";

describe("INVOICE_STATUS_OPTIONS", () => {
  test("offers draft first and all last", () => {
    expect(INVOICE_STATUS_OPTIONS.map((option) => option.value)).toEqual([
      "draft",
      "open",
      "paid",
      "void",
      "all",
    ]);
  });

  test("parses a search param into an invoice status", () => {
    expect(parseStatus(INVOICE_STATUS_OPTIONS, "paid", "draft")).toBe("paid");
    expect(parseStatus(INVOICE_STATUS_OPTIONS, "accepted", "draft")).toBe(
      "draft",
    );
  });
});
