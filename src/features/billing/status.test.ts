import { describe, expect, it } from "vitest";
import { customerOrderStatus } from "@/features/billing/status";

describe("customerOrderStatus", () => {
  it.each([
    ["draft", "In review"],
    ["open", "Awaiting payment"],
    ["paid", "Paid"],
    ["void", "Cancelled"],
    ["uncollectible", "Unpaid"],
    [null, "In review"],
  ] as const)("names %s as %s", (status, label) => {
    expect(customerOrderStatus(status)).toBe(label);
  });
});
