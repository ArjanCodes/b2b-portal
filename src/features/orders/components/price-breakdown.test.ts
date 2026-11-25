import { describe, expect, it } from "vitest";
import { getTaxLabel } from "@/features/orders/components/price-breakdown";

describe("getTaxLabel", () => {
  it("distinguishes reverse-charge from zero-rated VAT", () => {
    const reverseCharge = getTaxLabel({
      type: "reverse-charge",
      pct: 0,
      amount: 0,
    });
    const zeroRated = getTaxLabel({ type: "zero-rated", pct: 0, amount: 0 });

    expect(reverseCharge).toBe("Reverse charge (VAT 0%)");
    expect(zeroRated).toBe("Zero-rated (VAT 0%)");
    expect(reverseCharge).not.toBe(zeroRated);
  });

  it("formats exclusive VAT with its percentage", () => {
    expect(getTaxLabel({ type: "exclusive", pct: 21, amount: 2_100 })).toBe(
      "Tax (21%)",
    );
  });
});
